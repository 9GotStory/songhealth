# Songhealth — Design System & Public UI Contract

> **Status:** v2.0, current. Feature 006's design was accepted on #144; Feature 007's
> bounded refinements follow spec #190, implemented by #191–#198, and were accepted on #190
> (Product Owner, 2026-11-10: #190 comment 6759434955). Feature 008's redesign follows spec #239,
> implemented by #240–#250, and was accepted on #239 (Product Owner, 2026-11-13: #239 comment
> 6841960594). Feature 009's redesign of the News lists and the Post page follows spec #280,
> implemented by #281–#287, and was accepted on #280 (Product Owner, 2026-11-15: #280 comment
> 6891402807). Feature 010's redesign of the Activities, Announcements and Documents pages follows
> spec #311, implemented by #312–#318, and was accepted on #311 (Product Owner, 2026-11-17: #311
> comment 6936494700). Feature 011's redesign of the Health Information hub, the Health Reports,
> Services and Health Services pages follows spec #338, implemented by #339–#346, and was accepted
> on #338 (Product Owner, 2026-11-19: #338 comment 6999055380). Feature 012's redesign of the
> About pages, the Contact page and a Basic Page follows spec #365, implemented by #366–#372, and
> was accepted on #365 (Product Owner, 2026-11-21: #365 comment 7060805067). Feature 013's
> redesign of the ITA pages follows spec #392, implemented by #393–#397, and was accepted on #392
> (Product Owner, 2026-11-23: #392 comment 7092932555). Feature 014's light row tile and
> `/health`'s and `/about`'s cards follow spec #417, implemented by #418–#421, and were accepted
> on #417 (Product Owner, 2026-11-24: #417 comment 7120317286). Feature 015's redesign of Search
> and the 404 page, the last two public pages in the earlier look, follows spec #432, implemented
> by #433–#436, and was accepted on #432 (Product Owner, 2026-11-25: #432 comment 7151135270);
> with it every public page has the new design. Feature 016, the production track (spec #450),
> changes no page; v1.10 records the blueprint's new version (#452). Feature 018's Feedback page
> follows spec #512, built by #513 to #516. Feature 019's lightbox follows spec #551, built by
> #552. Feature 020, procurement notices from e-GP (spec #680), changes no page in its first
> tickets; v1.13 is its version, and §13 names the blueprint without one (#681 and its retro).
> Feature 021's illustration-led redesign of every public page follows spec #692, built from #693:
> v2.0 is its version, rewritten section by section with its tickets.
> **Updated:** 2026-12-30 (Feature 021 #706); first drafted 2026-10-30
> **Target:** Songhealth public website (Astro SSR + integrated EmDash)
> **Repository path:** `docs/design/DESIGN.md`
> **Source of the design:** the code (the tokens in `src/styles/global.css` and the components in
> `src/components/`) with this document (`docs/adr/0007`)
> **History:** the Figma file "Songhealth — Homepage Concept v1", kept unchanged and described in
> `docs/design/homepage-concept-v1.md`
> **Design policy:** Tailwind CSS **v4 only**, Astro-first, Lucide vector icons, no emoji as UI
> iconography.

> **Feature 007 decision (Product Owner, 2026-11-07; #190 comment 6707205912):**
> Header B below 1024 px uses compact Search/Contact utility links and a 44×44 px icon-only
> native menu. The released space belongs to the identity at its existing type size (§7.4).
> Breadcrumb B below 640 px limits only the current label to one line with ellipsis when needed;
> its full text, ancestor hierarchy and H1 remain (§7.5). Feature 007's cards of an item, a
> Service and an Activity took whole-card native links and a green hover edge/title (§7.3).
> Quick Access B below 640 px keeps two cards to a row, with the label above and the arrow on a
> separate lower-right row; the accepted taller cards replace the crowding limit (§7.3, §10).
> Titles also keep "ร้องเรียน" on one line, through the shared list and its existing scope (§4.1).
> Pagination B below 640 px centers the page number above Previous-left and Next-right; the height
> it adds where one row fit is an accepted tradeoff (§7.6).
> FilterForm B makes "ล้างตัวกรอง" an outlined soft secondary pill, as tall as "แสดงผล" at every width;
> it stays a native link to the unfiltered list, shown only for applied filters (§7.7).
> Empty Post page row B: a News or Health Content post with no body, source or topics ends with
> whichever of its header and its picture's link ends lower, without the empty row and its 2 rem
> gap; the rest of the post layout remains (§9.1, §10).
> This amendment implements #191–#198.

> **Feature 008 decision (Product Owner, 2026-11-10 and 2026-11-11; spec #239, #239 comments
> 6786536858 and 6786631899):** the public site is redesigned page by page in the "bold modern"
> look the Product Owner chose from a prototype, the Homepage first, on the existing colours, radii
> and Noto Sans Thai. Every page takes the new shell at once (§7.4): one sticky header row with a
> round search link and no utility bar, no header link to `/contact`, and the deep green footer with
> the official channels as pills. Five colours join the tokens (§3.1). The direction is §2's, in
> place of "Evolve Concept v1; add no new style" and "Neutral surfaces first". #240 to #249
> implement the shell and the Homepage (§7.4, §8), each with its own decisions in §13's change
> history, and #250 the direction, the measures and the limits (§2, §6, §8.2, §10). Every other
> page keeps its content's design under the new shell until its own feature.

> **Feature 009 decision (Product Owner, 2026-11-13; spec #280):** the News, Health News and Health
> Content lists and the Post page of a News, Activity or Health Content item are redesigned after
> the Homepage as it is built, "เราจะต้องเป็นไปแนวทางเดียวกันของหน้าแรกนะ", in the look the Product
> Owner picked from a prototype's variant C. A page's heading lies on the deep green field with its
> breadcrumb in white, and what follows starts over the field's lower edge (§7.8). `/news` is headed
> "ข่าวประชาสัมพันธ์" under the label "ข่าวสาร"; its title in the head, the menu and the breadcrumb
> stay "ข่าวสาร". Every address, read and behaviour stays, and no colour, type size, radius or
> shadow joins the tokens. #281 to #286 implement the three lists and the Post page (§7.3, §7.8,
> §9), each with its own decisions in §13's change history, and #287 the documents, the measures
> and the limits (§2, §3.2, §6, §10). Every page outside the feature keeps its design.

> **Feature 010 decision (Product Owner, 2026-11-15; spec #311, #311 comment 6895825492):** the
> Activities list, the Announcements list and an Announcement's page, and the Document repository
> and a Document's page are redesigned after the Homepage and Feature 009's pages as they are
> built, in the look the Product Owner picked from a prototype. Each list is headed on the deep
> field as Feature 009's lists are (§7.8): `/activities` under the label "ภาพกิจกรรม",
> `/announcements` under "แจ้งให้ทราบ" and `/documents` under "เข้าถึงข้อมูล"; their H1s, leads,
> titles in the head, menu items and breadcrumbs stay. Every address, read and behaviour stays, and
> no colour, type size, radius or shadow joins the tokens. #312 to #317 implement the five pages,
> each with its own decisions in §13's change history, and #318 the documents, the measures and the
> limits. Every page outside the feature keeps its design.

> **Feature 011 decision (Product Owner, 2026-11-17; spec #338, #338 comment 6941491587):** the
> Health Information hub (`/health`), the Health Reports list and a Health Report's page, the
> Service catalog and a Service's page, and the Health Service Directory and a Health Service's
> page are redesigned after the Homepage and Features 009 and 010's pages as they are built, in the
> look the Product Owner picked from a prototype. Each list is headed on the deep field as Feature
> 009's lists are (§7.8): `/health` and `/health/reports` under the label "สุขภาพ", `/services`
> under "บริการ" with its two related links under the lead, and `/health-services` under
> "หน่วยบริการ"; their H1s, leads, titles in the head, menu items and breadcrumbs stay. `/health`
> shows its two destinations as the Homepage's Quick Access tiles (§7.3, §8.11). Every address,
> read and behaviour stays, and no colour, type size, radius or shadow joins the tokens. #339 to
> #345 implement the seven pages, each with its own decisions in §13's change history, and #346
> the documents, the measures and the limits. Every page outside the feature keeps its design.

> **Feature 012 decision (Product Owner, 2026-11-19; spec #365, #365 comment 7000119315):** the
> About pages (`/about`, `/about/organization`, `/about/leadership`, `/about/personnel`,
> `/about/policies`, `/about/plans`, `/about/results`), the Contact page and a Basic Page are
> redesigned after the Homepage and Features 009 to 011's pages as they are built, in the look the
> Product Owner picked from a prototype. The About Document pages and `/about/personnel` are
> headed on the deep field as the other lists are (§7.8) under the label "เกี่ยวกับเรา",
> `/about/leadership` under "บุคลากร" and `/contact` under "ติดต่อ"; a Basic Page, on
> `/pages/{slug}`, `/about/organization` and `/about`, opens on the field with the Post page's
> header (§9.9). Over the field's edge the About Document pages show the Document repository's
> rows with their downloads, Leadership a featured first leader and white cards and Personnel a
> white panel per unit, both with the Homepage Leadership strip's ringed circle (§7.3, §8.5),
> `/about` its six sub-pages as the Homepage's Quick Access tiles (§8.11), and `/contact` Office
> Contact's details in a white card (§9.10). Every address, read and behaviour stays, and no colour, type size,
> radius or shadow joins the tokens. #366 to #371 implement the pages, each with its own decisions
> in §13's change history, and #372 the documents, the measures and the limits. Every page outside
> the feature keeps its design.

> **Feature 013 decision (Product Owner, 2026-11-22; spec #392, #392 comment 7075910252):** the
> ITA landing (`/ita`), a fiscal year's page (`/ita/{fiscal-year}`) and a MOIT's page
> (`/ita/{slug}`) are redesigned after the Homepage and Features 009 to 012's pages as they are
> built, in the look the Product Owner picked from a prototype. The landing and a fiscal year's
> page are headed on the deep field as the lists are (§7.8), under the label "ITA"; a MOIT's page
> opens on the field with the Post page's header, its fiscal year in the outlined pill and "MOIT n"
> opening its H1 (§9.11). Over the field's edge the landing shows each fiscal year as a large white
> card, a year's page each MOIT as a white row with its number on the Document row's gradient tile,
> and a MOIT's page its table of contents in a white panel beside or above its Requirement cards,
> each Requirement's number on a unit panel's soft tile (§7.3, §8.3). Every address, read and
> behaviour stays, and no colour, type size, radius or shadow joins the tokens. #393 to #396
> implement the pages, each with its own decisions in §13's change history, and #397 the
> documents, the measures and the limits. Every page outside the feature keeps its design.

> **Feature 014 decision (Product Owner, 2026-11-23; spec #417, #417 comment 7094711736):** every
> row tile of 68 px (92 px from `sm`) turns light and the rows share one tile (`RowTile`): flat
> `surface-soft`, its icon, a MOIT's number or an Announcement's day `brand-primary`, its second
> line `brand-dark` (§3.2, §7.3). A closed Announcement's tile is white with a `border-default` edge
> and its lines `text-secondary` (§8.7). `/health`'s and `/about`'s destinations are the Service
> catalog's cards, each with its page's heading icon and from `sm` a summary, in place of the Quick
> Access tile's list form (§7.3, §7.8, §8.4, §9.9). #418 builds the tile on the file, MOIT, Health
> Report and Health Service rows, #419 on an Announcement's date tile with the closed one, #420 the
> cards and #421 the documents, the measures and the limits, each with its own decisions in §13's
> change history. Nothing a page reads, orders or links to changes, and no colour, type size, radius
> or shadow joins the tokens. The section heading's tile, the ITA year card's tile, the 48 px tile
> of a card without a picture and the Homepage's Quick Access keep their look.

> **Feature 015 decision (Product Owner, 2026-11-24; spec #432, #432 comment 7121642793):** Search
> (`/search`) and the site's 404 page, the last two public pages in the earlier look, are
> redesigned after the Homepage and Features 009 to 014's pages as they are built, in the look the
> Product Owner picked from a prototype; with them every public page has the new design. `/search`
> is headed on the deep field as the lists are (§7.8), under the label "ค้นหา" over the H1
> "ค้นหาข้อมูล", and carries the Homepage hero's white search pill on the field, now the site's one
> pill (`SearchPill`, §7.8), which takes the `accent-warm` focus ring around it while its field has
> focus; with results the groups and the count lie on a white card over the
> field's edge, then each result is a white row that is one link, the Health Report row's, with the
> light row tile holding its kind's list heading icon (§5, §7.3), and with nothing to show the
> state's empty state lies over the edge. The 404 page opens on the same field without a
> breadcrumb, under the label "ขออภัย" over its H1 with `search-x`, its sentence, the same pill,
> empty, in place of its link to `/search`, and its links to the Homepage and to `/contact` as
> `/services`' links under its lead (`FieldLinks`, §7.8). Nothing a search reads, matches, ranks,
> groups, counts, pages or links to changes, the 404 page answers and discloses as it did, and no
> colour, type size, radius or shadow joins the tokens. #433 builds `/search` on the field, #434 a
> result's row, #435 the 404 page and #436 the documents, the measures and the limits, each with
> its own decisions in §13's change history; #436 also moves the pill's focus ring from its field
> to the whole pill, as the Product Owner asked in its walkthrough.

> **Feature 018 decision (Product Owner, 2026-12-09; spec #512, #512 comment 7557355131):** the
> Feedback page, `/contact/feedback`, joins the Contact page: a citizen sends the office a
> complaint about a service, a complaint of corruption, a compliment or a suggestion and gets a
> Reference number, built in the look the Product Owner picked from a prototype (variant A, P1):
> `/contact`'s field and heading, and the form in one white card over the field's edge, the site's
> first form with several fields, whose pattern later forms follow (§9.12). Two colours join the
> tokens, `status-error` and `status-error-soft` (P2), for a refused field and a failed send.
> `/contact`'s first route card leads to the page. #513 builds the page and its three answers, with
> its decisions in §13's change history.

> **Feature 019 decision (Product Owner, 2026-12-15; spec #551):** a picture opens on the page it
> belongs to. An Activity's photos, as one set with the folded ones, and a Post page's picture,
> alone, open in a lightbox over the page, where a citizen zooms in and goes from photo to photo;
> closing it, with the browser's Back too, leaves the page where it was, and where it cannot run the
> links open the files (§9.1, §9.2, §9.13). PhotoSwipe 5.4.4's stylesheet joins as the one named
> exception to §3 rule 4. #552 builds it, with its decisions in §13's change history.

> **Feature 020 decision (Product Owner, 2026-12-22 to 2026-12-25; spec #680, #680 comment
> 8050119826):** the office's procurement notices come to the site from e-GP as e-GP
> Announcements (`GLOSSARY.md`), and on the pages as they are an e-GP Announcement is an
> Announcement like any other: the feature's first tickets change no page, token, component or
> measure. A later ticket of the feature, after the redesigned Announcements pages are in `main`,
> designs three states on them, from a prototype screenshot the Product Owner picks: the
> Announcement page with text and no file, the kind of notice on a row, and the page header's
> date. #681 brings §13's citation of `10` to its new version; each ticket's decisions go in §13's
> change history.

> **Feature 021 decision (Product Owner, 2026-12-24 to 2026-12-26; spec #692, #692 comments
> 8062454817, 8062590272, 8063394880, 8097192458 and 8097715583):** every public page is redesigned
> in the illustration-led look the Product Owner signed off from a prototype, page by page, in
> place of the bold modern look of Features 008 to 015: Mitr for headings and titles and Anuphan
> for every other text and every number; a tinted hero with a white card and drawings in place of
> the deep green field; white cards with two soft shadows; and drawings on tinted cards. The
> colours keep their values and three tints join them. The shell comes first, on every page at
> once: a white bar with one button "เมนู" and no menu entry, a panel of six entries with their
> pages, and a dark card as the footer (§7.4). A page keeps the look this document gives it until
> its own ticket. Every address, the model and the Admin stay. Each ticket records its part here,
> with its own decisions in §13's change history.

## 1. Scope, authority and status

This document records the public presentation of Songhealth: its tokens, its components, the
layouts of its pages and the rules they follow. It creates no content type, route or CMS
behaviour.

Higher-priority sources prevail:

1. Product Owner decisions.
2. `docs/website-modernization-docs/current/00`–`09` (product/behavior) and
   `current/10-system-blueprint.md` (architecture).
3. `GLOSSARY.md` and accepted decisions in `docs/adr/`.
4. Specs and tickets.

With the code, this document is the design's source (ADR 0007). A design change is made in the
code and recorded here in the same pull request. A page that departs from this document is a
pending confirmation for the Product Owner (CODING_STANDARDS "Public pages"). The Figma file is
history: it is not edited, and no page is built from a fresh read of it.

Engineering baseline: one server-rendered Astro 7.4.14 application with EmDash 1.1.0 as its
integrated CMS, TypeScript, PostgreSQL 18.7. The public UI creates no second frontend application,
custom CMS or page builder.

## 2. Design direction

**Illustration-led, page by page** (Feature 021, spec #692): the look the Product Owner signed off
from a prototype, on the branch `prototype/illustration-redesign`. Friendly drawings on tinted
grounds, white cards with soft shadows, rounded Thai headings in Mitr over text in Anuphan (§4),
and quiet surfaces between them: sections on white and on the page's tint, `brand-dark` for text
and the footer. The shell and the typefaces have it on every page since #693 (§7.4); a page's
content has it from its own ticket, and until then keeps the direction below. The Homepage has its
hero, its section headings and its order since #694 (§8, §8.1), its Leadership strip, Services and
Quick Access since #695 (§8.4, §8.5, §8.11), its News and Activities since #696 (§8.6, §8.10), its
Health Information and Contact Summary since #697 (§8.8, §8.11), and its Announcements since #703
(§8.7). `/news` and Health News have it whole since #698 (§7.9), a News item's page and a
Basic Page on `/pages/{slug}` since #699 (§9.3, §9.9), and the Health Content list and its pages since
#700 (§7.9, §9.14), the Activities list and an Activity's page since #701 (§7.9, §9.2), the
Announcements list since #702 (§7.9), an Announcement's page since #704 (§9.4), the Documents list and
a Document's page since #705 (§7.9, §9.5), and the Health Service Directory and a Health Service's page
since #706 (§7.9, §9.8).

**Bold modern, on the site's own colours,** the direction of Features 008 to 015, which each page's
content keeps until its ticket of Feature 021: citizen-first, useful, credible and accessible, in a
layered look that reads as a current official site and stays recognizably connected to the local
health-service network.

- **A redesign, page by page, the Homepage first** (spec #239). The Product Owner found the site
  too plain, "ตอนนี้ฉันอยากปรับปรุง design frontend ทั้งหมด เนื่องจากมันดูเรียบง่ายเกินไป" (2026-11-10),
  and asked for a new design: "รอบนี้ออกแบบใหม่เลย". The Homepage has it (§8), and the shell had it
  until Feature 021's (§7.4). Feature 009 brought it to the News lists and to
  Post pages (spec #280), which have Feature 021's look since #698 to #701; its list heading on the
  deep field stays (§7.8). Feature 010 brought that heading to the Announcements list and to the
  Documents list, and a Document's page its card over the field's edge (spec #311); they have
  Feature 021's look since #702 and #705 (§7.9, §9.5), and the About Document pages keep its rows with
  the file's type on a tile, the title linking to the Document's page and the file's own download
  (§7.3; #315). Feature 011 brings the list's heading to the
  Health Information hub, the Health Reports list and the Service catalog (spec #338; §7.8; #339),
  and brought it to the Health Service Directory, which has Feature 021's look since #706 (§7.9): `/services` with its two related links under the lead, and
  `/health` with its two destinations over the field's edge, the Service catalog's cards since
  Feature 014 (§7.3; #420). `/services` shows the Services as white cards with their icon (§7.3;
  #340), and `/health/reports` rows with the report's tile carrying its fiscal
  year, each one link over the whole row (§7.3; #342). A Health Report's page opens on the field
  with the Post page's header, its report date and type in pills, and lays its report Document's
  file first in one white card over the field's edge, then its details (§9.6; #343). A Service's
  page opens on the field with its categories in pills, lays its details and external link in the
  card, and follows them with its guidance, its related Documents and the Health Services that
  offer it as rows with their map (§9.7; #344). Feature 012 brings the list's heading to the About
  Document pages, `/about/policies`, `/about/plans` and `/about/results` (spec #365; §7.8; #366),
  under the label "เกี่ยวกับเรา", and over the field's edge Document rows with
  their downloads (§7.3). `/about/leadership` is headed the same way under the label "บุคลากร",
  with the first leader in a featured card across the row and the others in white cards over the
  field's edge, each with the picture in a ringed circle (§7.3; #367).
  `/about/personnel` is headed the same way under the label "เกี่ยวกับเรา", with a white panel per
  organizational unit over the field's edge, its people inside as compact rows with the same
  ringed circle (§7.3; #370). A Basic Page in the About section, `/about/organization`,
  opens on the field with the Post page's header, its title and summary, then its body in the text
  column and its related Documents with their downloads under Feature 008's section heading (§9.9;
  #368). `/about` opens on a list's field with the same header, its six sub-pages over the field's
  edge,
  the Service catalog's cards since Feature 014 (#420), then its body and related Documents (§7.3,
  §9.9; #371). `/contact` is headed as a list under the label "ติดต่อ", with Office Contact's
  details in a
  white card over the field's edge, a row per detail with its icon, then the official channels as
  pills under Feature 008's section heading and the two routes onward as white cards (§7.8, §9.10;
  #369). Feature 013 brings the list's heading to the ITA landing (spec #392; §7.8; #393), under
  the label "ITA", with each fiscal year that has a published MOIT as a large white card over the
  field's edge, its year as an H2 beside a gradient calendar tile (§8.3), and to a fiscal year's
  page (#394), under the same label, with each of the year's MOITs as a white row over the edge,
  its number on the Document row's tile, light since Feature 014 (§8.3). A MOIT's page opens on the field with the
  Post page's header, its fiscal year in the outlined pill and "MOIT n" opening its H1, no larger
  than H2 size (§8.3, §9.11; #395), and its table of contents' panel and Requirement cards lie
  over the field's edge (§8.3, §9.11; #396). Feature 015 brings the list's heading to Search
  (spec #432; §7.8; #433), under the label "ค้นหา" over the H1 "ค้นหาข้อมูล", with the Homepage
  hero's search pill of Feature 008 on the field (§7.8), nothing over the field's edge before a search, and after
  one the groups and the count on a white card over the edge, then the results and the pager, or
  the state's empty state over the edge. The site's 404 page opens on the same field without a
  breadcrumb (§7.8; #435), under the label "ขออภัย" over its H1 "ไม่พบหน้าที่คุณต้องการ" with
  `search-x`, its sentence, the same search pill, empty, and its links
  to the Homepage and to `/contact` as `/services`' links under its lead, with nothing over the
  field's edge. With it every public page has the new design (spec #432).
- **Its sources:** variant H, "bold modern", of the Homepage prototype, which the Product Owner
  picked on 2026-11-11, "แบบนี้สิ ดูดีขึ้นมาเยอะเลย", after turning down a flat, hairline variant,
  "มันยังดูธรรมดา เรียบง่ายเกินไป ไม่ได้ดูทันสมัย หรือ สมัยใหม่เลย", and naming two sites as the look
  to aim for, <https://spss.up.ac.th/default> and <https://www.up.ac.th/>. The prototype is a
  throwaway on the branch `prototype/home-redesign` (`docs/prototypes/home-redesign.md` there): it
  shows the look, and each rule is in this document and the code.
- **The identity stays:** the tokens' colours and radii ("สีควรใช้สีเดิมของระบบ design token
  ของเราดีอยู่แล้ว"); Feature 021 changes the typeface alone of what stayed (§4). A colour or a type
  size the look needs beyond them is a named token or utility with its source (§3 rule 6, §3.1).
- **Brand-colour fields and layered cards.** Green is a surface as well as an accent: the deep
  green field under a list's heading or a post's header, and the footer. White cards with soft shadows lie on them and over a section's edge,
  and a section opens with an icon tile and a large heading (§7.8). Buttons, badges and chips
  are pills.
- **The page moves, and never to say something:** an entrance, a reveal, a hover and a loading
  state, all off under the visitor's reduced-motion setting, and nothing that moves without end
  (§8.12).
- **Prioritize tasks and content**, not decorative dashboard statistics or giant portal menus. A
  number on a page is read from content.
- **Clear reading hierarchy:** the office's summary and a useful search first, prominent Featured
  content, visible service choices, who leads the office, recent News and Announcements, health
  knowledge and contact details.
- **Imagery:** genuine, permitted local imagery. Most of the office's pictures are One Pages
  (GLOSSARY): a page shows one whole, and so does a card, since a One Page is
  portrait (§7.3, §8.6); a landscape or square picture that fills its frame shows its middle, or the part
  around a focal point staff set (§7.3, §8.1, §9). An icon on a plain ground
  stands in where an item has no picture; it never replaces an editorial image.
- **Content-driven cards:** never invent CMS records to fill a grid; show fewer cards or hide an
  optional section, as `04-homepage.md` requires.

## 3. Technology and styling rules

1. **Tailwind CSS v4 only** for the public UI, through the official `@tailwindcss/vite` plugin
   (ADR 0001).
2. The tokens are `@theme` variables in `src/styles/global.css`, which clears Tailwind's default
   colours, type scale, radii and shadows, so a template can use only these tokens (§3.1).
3. Templates style with utility classes in Astro components. The global stylesheet holds only the
   tokens, the base styles (the page gutter, the focus ring, the headings' typeface, and the rule that
   hides the open menu's panel while a part of the page or the footer has focus, §7.4), the utilities (`page-container`;
   `focus-ring-on-dark`, `focus-ring-on-light` and `focus-ring-banded`; the header's `header-title` and `scroll-cue`, the menu's panel's (§7.4);
   the hero band's `hero-band` (§8.1); the drawings' motion, `drawing-move` and `drawing-on-point` (§5.1, §8.12); Feature
   008's `deep-field` and `section-title`, and its motion, §8.12:
   `hero-enter`, `scroll-reveal` and `picture-shimmer`; with the keyframes they run) and the `.rich-text` typography of Portable Text
   bodies, which EmDash renders as plain HTML that takes no utility classes. A list's heading
   uses `deep-field`, `section-title` and `hero-enter` (§7.8), a page's header on the field
   `deep-field` and `hero-enter` (§9.1), and the cards of News and Activities
   `scroll-reveal` and `picture-shimmer` (§7.3).
4. No other plain CSS selectors for component styling, no CSS Modules, Astro `<style>` blocks or
   CSS-in-JS, and no Tailwind v3 setup or `tailwind.config.js`. An inline `style` carries only a
   value computed from content.
   **One named exception** (spec #551 decision 19): the lightbox (§9.13), whose elements PhotoSwipe
   5.4.4 makes itself, where no utility class can reach them. `src/styles/lightbox.css` imports the
   library's stylesheet and overrides it with the tokens, and loads only when a picture is first
   opened.
5. States and widths use Tailwind's variants (`hover:`, `focus-visible:`, `group-*`, `max-sm:`,
   `supports-[…]:`, `group-data-*:` and the breakpoints of §6). Pages work without client
   JavaScript (§11).
6. A colour or type style the tokens lack becomes a named token with its source, and §3.1 records
   it. An arbitrary value is for a measured detail only, such as the post picture's `28rem`
   column.
7. These rules cover the public presentation. EmDash's Admin and its Edit mode are not restyled.

### 3.1 Tokens

The tokens began as Concept v1's variables and keep their names. Colours:

| Token | Value | Use |
| --- | --- | --- |
| `brand-primary` | `#0b6b57` | links, primary buttons, the focus ring on light surfaces; the icon or a MOIT's number on a row's light tile (§7.3) |
| `brand-dark` | `#123c33` | headings, the deep green field, dark bands; the file's type, "MOIT" or a report's fiscal year on a row's light tile (§7.3); the day on an Announcement row's date tile (§7.3; #702) |
| `accent-warm` | `#f3c95f` | the line under the menu's current entry (§7.4) and, in Feature 021, the `sun` ground of a card with a drawing (§8.4); a status that needs attention, the skip link, the focus ring and eyebrows on dark surfaces; the label of a hero's card (§7.9, §8.1) and the drawings' `sun` (§5.1), on `/about/leadership` the ring of the featured first leader (§7.3), on the Homepage the icon tile of a large Activity tile without a picture (§8.10), and on an Announcement's date-tile row and in the hero of its page the pill of one that is not open yet (§7.3, §8.7, §9.4; #702 to #704); on the field under a list's heading, the heading's icon tile and the search pill's submit button (§7.8); on `/services`, `/health` and `/about`, the tile of the catalog's card under the pointer (§7.3; Feature 011 #340, Feature 014 #420); on a Document's header the pill of a superseded or expired status (§9.5), and on a Health Report's header the pill of "วันที่รายงาน" and the report date (§9.6); on a fiscal year's card on the ITA landing, the `calendar-check` on its gradient tile (§8.3); on a Health Report's and a search result's row, the arrow's circle under the pointer (§7.3); the rows' light tile (Feature 014 #418) and an Announcement's date tile (#702) hold none; on a MOIT's header, "MOIT n" opening its H1 on the deep field (§9.11) |
| `text-primary` | `#16211d` | body text |
| `text-secondary` | `#65736d` | leads, meta lines |
| `bg-page` | `#f6f9f7` | the page |
| `surface-base` | `#ffffff` | cards, white bands |
| `surface-soft` | `#eaf5f0` | soft bands, the hero's band (§8.1); the ground of a row's light tile (`RowTile`): the file tile of a Document row and of the card on a Health Report's page, and a MOIT's, a Health Report's, a Health Service's under a Service and a search result's row's tile (§7.3, §8.3, §9.7; Feature 014 #418; Feature 015 #434), the tile of a directory row (§7.3; #706), the date tile of an Announcement's row (§7.3, §8.7; #702, #703), and the tile of a file row, which the card on a Document's page has too (`FileKind`, §7.3, §9.5; #704, #705) |
| `border-default` | `#dce7e2` | borders; the lines between the rows of a panel, the edge of a panel of Announcements on white (§8.7, §9.4; #703, #704), the edge of a Document's type over its title (§9.5; #705) and the 1 px edge of a closed Announcement's date tile (§7.3; Feature 021 #702) |
| `divider` | `#dbe8e3` | separators inside a white box: the line above a post's topics; the rule in the card on a Health Report's page is `border-default` (§9.6) |
| `hero-chip`, `hero-secondary-fill`, `hero-secondary-border` | white at 12 %, 6 %, 28 % | the Feedback page's handling pill on the field (§9.12); a secondary link on a dark surface |
| `text-secondary-on-soft` | `#5a6761` | secondary text on `surface-soft` (contrast fix, #51), and on the light hero the dates of a News item (§9.3; #699) and of a Health Content (§9.14; #700), on a row of the Announcements list its type and the edge and words of "ปิดแล้ว" (§7.3; #702), which an Announcement's page has too with its dates' names, a Document's page its facts' names (§9.5; #705), a file row its facts line (§7.3; #704), and a directory row its facts line and its official name, and both pages of the Health Services their facts' names (§7.3, §7.9, §9.8; #706). Its value keeps 4.5:1 where that hero's blue and green lights mix (Product Owner, 2026-12-28: #700 comment 8157518684) |
| `border-input` | `#7a8a83` | input boundaries (contrast fix, #51) |
| `procurement-border` | `#c9dbf3` | Feature 008's (#239), named for a badge's edge that left with #703; in Feature 021 the `blue` ground of a card with a drawing (§8.4) |
| `status-error` | `#b42318` | a refused field's message and the required mark `*`; the failed send's alert: its 1.5 px edge, its `circle-alert` and "ส่งเรื่องไม่สำเร็จ" (§9.12; spec #512, P2; Feature 018 #513) |
| `status-error-soft` | `#fef3f2` | the failed send's alert's fill (§9.12; spec #512, P2; Feature 018 #513) |
| `deep-highlight` | `#0f8a70` | the highlight in the deep green field's gradient (Feature 008, #239) |
| `plain-visual-to` | `#d6ece2` | Feature 008's (#239), named for a visual that left with #701; in Feature 021 the `mint` ground of a card with a drawing (§8.4), the green light of the hero's band (§8.1; #694) and a tint of the drawings' shapes (§5.1) |
| `sky`, `peach`, `sage` | `#dbe7f7`, `#fbe7b3`, `#9ccdb9` | three grounds of a card with a drawing, beside `mint`, `blue` and `sun`; `sky` and `peach` are also the hero's soft lights (§8.1; #694), and all three tint the drawings' shapes (§5.1) (spec #692 "Foundations"; #693). Decoration: no text, edge or icon takes them. The grounds come in turn with `mint`, `blue` and `sun` (§8.4; #695) |

The search pill's page and the lists use `deep-highlight`, in the `deep-field` utility's gradient, and
the hero band `plain-visual-to`, beside `sky` and `peach` (`hero-band`, §8.1). Some fills are a token at an opacity, not a token of their own: the ring on a list's field,
`surface-base` at 18 % (§7.8), the hero's two paler waves, the
next section's colour at 32 % and 58 % (§8.1), the footer's quiet text, `surface-base` at 80 % (§7.4), the outlined pill on a header
on the field, such as a Health Report's type, its outline `surface-base` at 40 % (§9.6), and the breadcrumb's separators on the
deep field, `surface-base` at 75 % (§7.5).

Two scales stand side by side. Feature 021's (spec #692 "Foundations"; #693), as size / line
height / weight, the size in px between its two ends, which are rem so that it follows the
visitor's text size:

| Token | Style | Use |
| --- | --- | --- |
| `headline` | 32 to 68 / 1.25 / 500 | the Homepage's headline |
| `page-title` | 30 to 52 / 1.25 / 500 | an inner page's H1 (§7.9) |
| `page-title-44`, `-40`, `-36` | 26 to 44 / 1.3, 26 to 40 / 1.35, 24 to 36 / 1.4, at 500 | the H1's smaller steps for a long title; the H1 of a News item (§9.3; #699), of a Health Content (§9.14; #700), of an Activity (§9.2; #701), of an Announcement (§9.4; #704), of a Document (§9.5; #705), of the Health Service Directory (§7.9; #706) and of a Health Service (§9.8; #706) is `page-title-44` |
| `section-heading` | 26 to 38 / 1.25 / 500 | a section's H2, on the Homepage, on a list with the light hero (§7.9) and at the foot of an item's page (§9) |
| `card-title-large`, `card-title` | 22, 20 / 1.4 / 500 | a card's title, a hero's card's among them (§7.9, §8.1), the first the heading of an Announcement's files, of a Document's file and of a Health Service's place and contact (§9.4, §9.5, §9.8; #704 to #706), and the Leadership strip's H2 (§8.5); the shell's telephone number is `card-title` at 600 (§7.4) |
| `service-name` | 17 to 22 / 1.35 / 500 | the name on a card with a drawing (§8.4; #695 comment 8115974934, item 4) |
| `card-title-fluid` | 17 to 22 / 1.4 / 500 | the title of a text card (§7.3; #697) |
| `tile-label` | 17 / 1.4 / 500 | the label of a Quick Access tile (§8.11; the same comment) |
| `lead-title` | 22 to 30 / 1.3 / 500 | the title of the Homepage's lead News (§8.6; #696) |
| `large-tile-title` | 18 to 24 / 1.35 / 500 | the title of the Homepage's large Activity tile (§8.10; #696) |
| `picture-card-title` | 18 / 1.45 / 500 | the title of a list's picture card from `sm` and of a photo card (§7.3; #698, #701), and the name on a directory row (§7.3; #706) |
| `row-title` | 17 / 1.45 / 500 | the title of a News row (§8.6; #696), of a picture card and a photo card below `sm` (§7.3; #698, #701), and of a file row (§7.3; #704) |
| `small-card-title` | 16 / 1.45 / 500 | the title of a small card (§7.3; #696) and of a date-tile row (§7.3; #702) |
| `tile-day` | 22 / 1.1 / 600 | the day on a date-tile row's tile (§7.3; #702) |
| `tile-month` | 12 / 1.3 / 400 | the month and the year under it (§7.3; #702) |
| `copy` | 16 / 1.7 / 400 | text |
| `15`, `14`, `13`, `12` | their px / 1.7 / 400 | small text |
| `telephone-large` | 34 to 52 / 1.15 / 600 | the telephone number of the Homepage's Contact Summary (§8.11; #697 comment 8132826995, item 1) |
| `status-number` | 72 to 136 / 1 / 600 | a status page's number |

The scale of the pages that wait for their ticket, as size / line height / weight in px. The
shell takes `body`, `body-large`, `label` and `small` from it. The typefaces' heaviest weight is 600, so a
weight of 700 shows the 600 face:

| Token | Style | Token | Style |
| --- | --- | --- | --- |
| `display` | 60 / 72 / 700, used by no template | `body-large` | 18 / 30 / 400 |
| `h1` | 46 / 58 / 700 | `body` | 16 / 26 / 400 |
| `h2` | 34 / 46 / 600 | `label` | 14 / 22 / 500 |
| `h3` | 24 / 34 / 600 | `small` | 13 / 20 / 400 |

One header style is a utility, not a step of the scale (§7.4): `header-title`, the office's name,
14 px at 320 px growing with the window to 16 px at 411 px, at 500 on a line of 1.3.
One Feature 008 style is a utility beyond the scale too (spec #239 "Tokens"), at 700 with -0.01 em
letter spacing: `section-title`, the H2 of a page's section under its label (`SectionHeading`), 26 /
38, then 36 / 48 from 640 px and 42 / 54 from 1,024 px. A list page's H1 on the deep field is
`section-title` too (§7.8).

Radii are named by their size in px: 14, 16, 18, 20, 22, 24, 26, 28 and 32, and `pill` (999 px).
In Feature 021 (spec #692 "Foundations") 28 is the hero's card's, a Service card's and the menu's
panel's, 24 another card's or panel's, 14 to 20 a tile's, a row's or a field's, the pill a chip's
or a button's, and 32 the footer's card's (§7.4). Six shadows: Feature 021's two, `soft`, a card at
rest, `0 1px 2px rgb(18 60 51 / 0.05), 0 12px 28px -16px rgb(18 60 51 / 0.18)`, and `lift`, a card
under the pointer, the hero's card and the menu's panel, `0 2px 4px rgb(18 60 51 / 0.06), 0 24px
48px -20px rgb(18 60 51 / 0.3)`; `card`, `0 10px 15px rgb(13 46 36 / 0.08)`; `header`, the header's
lower edge, a 1 px `border-default` hairline; `deep`, a card on the deep green field,
`0 30px 60px -20px rgb(13 46 36 / 0.35)`; and `tile`, a section heading's icon
tile on a light surface, `0 14px 26px -12px rgb(11 107 87 / 0.7)`. One container, `content`: 75 rem
(1,200 px). One breakpoint of the site's own, `wide`: 68.75 rem (1,100 px, §6). One length,
`--header-offset`: the room the sticky header takes at the top of the window, 68 px, and none on a
window under 480 px high, where the header does not stay (§7.4).

### 3.2 Contrast

The ratios of the pairs the pages use, computed from the token values (WCAG 2.2 AA: 4.5:1 for text,
3:1 for large text, input boundaries and focus indicators):

| Pair | Ratio |
| --- | ---: |
| `text-primary` on `surface-base` | 16.54:1 |
| `surface-base` on `brand-dark` | 12.21:1 |
| `brand-primary` on `surface-base`, or `surface-base` on `brand-primary` | 6.45:1 |
| `brand-primary` on `bg-page` | 6.09:1 |
| `brand-primary` on `surface-soft` | 5.78:1 |
| `text-secondary` on `surface-base` | 4.97:1 |
| `text-secondary` on `bg-page` | 4.69:1 |
| `text-secondary-on-soft` on `surface-soft` (`text-secondary` there would be 4.45:1) | 5.30:1 |
| `border-input` on `surface-base`, `bg-page`, `surface-soft` | 3.63, 3.42, 3.25:1 |
| `border-input` edge of the hero's search pill (§8.1; Product Owner, 2026-12-27: #694 comment 8112994066): against the pill's own white; against the band 2 px outside it, under its shadow and the soft lights, measured at `d7c1c77` at the five widths | 3.63:1; 2.72:1 or more |
| `accent-warm` focus ring on `brand-dark`, `brand-primary` | 7.75, 4.10:1 |
| `accent-warm` text on `brand-dark`; on `brand-primary` and the deep field, where small text is `surface-base` instead (§7.8) | 7.75:1; 4.10:1 or less |
| `accent-warm` ("MOIT n" opening a MOIT's H1, large text at H3 size and more) on the deep field: measured, 3:1 or more at the five widths (§9.11; spec #392 decision 8) | 5.46:1 or more (#395, at 320 px) |
| `text-secondary` (the tagline) on the header's `surface-base` | 4.97:1 |
| `brand-dark` (the office's name, the menu's entries and pages, the telephone number) on `surface-base`, and `surface-base` (the menu's button and "ติดต่อเรา") on `brand-dark` (§7.4) | 12.21:1 |
| `text-secondary-on-soft` (the opening hours) on the menu's panel, `surface-base` | 5.92:1 |
| `surface-base` at 80 % (the footer's quiet text) on `brand-dark` | 8.41:1 |
| `brand-primary` (the icon, a MOIT's number) and `brand-dark` (the file's type or "ไฟล์", "MOIT", a report's fiscal year) on a row's light tile (`RowTile`, flat `surface-soft`): the file tile of a Document row on the About Document pages and in a Service's related Documents, and in the card on a Health Report's page (§7.8, §9.6, §9.7), a MOIT's row (§8.3), a Health Report's row and a Health Service's (§7.3; spec #417 decision 12, prototype P1 A), and a search result's row, its icon alone (§7.3; Feature 015 #434), the same `brand-primary` on `surface-soft` as a MOIT's number by the token values | measured with `scripts/measure-text-contrast.ts --all-text --fold` at the five widths at `2d2b027` (#418): a MOIT's number 5.78:1; "PDF", "ไฟล์", "MOIT" and a report's fiscal year 10.94:1, as the token values and the prototype give them |
| `brand-dark` on `accent-warm` (a status that is not open yet) | 7.75:1 |
| `surface-base` (the breadcrumb, the label, the H1 and the lead) on the field under a list's heading (`/news`, Health News, Health Content at `fb11b3e`, #287; `/activities`, `/announcements`, `/documents` at `8643ef1`, #312; `/health`, `/health/reports`, `/services` with its links under the lead, `/health-services` at `06b4b58`, #339): measured with `scripts/measure-text-contrast.ts` at the five widths (§7.8) | 6.27:1 or more; the breadcrumb's current page 5.07:1 on `/health-services` at 375 px (#339) |
| `surface-base` (the breadcrumb, the H1, the summary, a category's words in its outlined pill and Health Content's review date) on the field under a Post page's header, and `brand-dark` on the `accent-warm` pill of "เผยแพร่" and the date: measured at `fb11b3e` with `scripts/measure-text-contrast.ts` on seven demo posts and one synthetic post at the five widths (§9.1, #287) | 5.34:1 or more (the breadcrumb's current page); the date pill 7.75:1 |
| `brand-primary` focus ring of a list's card against what lies beside it, its `surface-base` band, over the field's lower edge or the page (`focus-ring-banded`, §7.3): measured at `fb11b3e` with `scripts/measure-focus-contrast.ts` on `/news` at the five widths (#283, #287) | 5.09:1 or more; a few blended pixels at the cards' fractional edges at 1,024 and 768 px down to 2.77:1, under 0.5 % of the ring's neighbours |
| `accent-warm` focus ring of the search pill around its field, on the deep field (§7.8; `/search` and the 404 page): measured at `0015f4f` with `scripts/measure-focus-contrast.ts` at the five widths (#436) | under the ring 4.09:1 or more; beside it 3.36:1 or more; its button's `brand-primary` ring 6.45:1 under it |
| `brand-dark` (the headline) and `text-primary` (the subline) on the Homepage's hero band, over its soft lights, with a Featured item and without: measured at `1982cc2` with `scripts/measure-text-contrast.ts --all-text` at the five widths (§8.1, #694) | 9.68:1 or more (768 px); 13.54:1 or more (320 px) |
| `brand-primary` focus ring in the hero: around the search pill, on the band; around the pill's button, on the pill; around the Featured card, on the band: measured at `1982cc2`, the card's at `4581c07`, with `scripts/measure-focus-contrast.ts` at the five widths (§8.1, #694) | under the ring 4.86:1 or more; 6.45:1; 1 to 2 % of the card's ring under 3:1, where a drawing lies over the card's corner |
| `brand-dark` (the name) and `text-primary` (the summary) on a card with a drawing, over its tint and its wave: measured at `ce78f89` with `scripts/measure-text-contrast.ts --all-text` at the five widths, with six Services and with four (§8.4, #695) | mint 9.88:1 and 13.54:1 or more, sky 9.78:1 and 13.47:1, peach 10.00:1 and 13.66:1, blue 8.76:1 and 12.00:1, sun 7.87:1 and 10.95:1, sage, the lowest, 7.06:1 and 9.93:1 |
| `brand-dark` (a Quick Access tile's label) on its `bg-page` ground; on the Leadership strip, `brand-dark` (the heading, a name, the link) and `text-secondary` (the assignment) on `surface-base`: the same run (§8.5, §8.11) | 11.52:1; 12.21:1 and 4.97:1 |
| `brand-primary` focus ring of a card with a drawing, on `bg-page`; of a Quick Access tile and of the strip's link, on `surface-base`: measured at `ce78f89` with `scripts/measure-focus-contrast.ts` at the five widths, the card held at its resting place (§8.4, §8.5, §8.11, #695) | under the ring 6.09:1; 6.45:1. Beside it, under 0.5 % of its neighbours are under 3:1, blended pixels at the fractional edges |
| `surface-base` (the date and the title) on the large Activity tile, over a picture that is white all over, the lightest its gradient can lie on: measured at `d21049e` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/homepage-activities.ts` at the five widths (§8.10, #696) | the date 5.86:1 or more (1,440 and 320 px), the title 6.23:1 or more (320 px) |
| `brand-dark` (a title) and `text-secondary` (a date) of the lead News, a News row and a small card, on the section's ground: the same run (§7.3, §8.6, §8.10) | a title 12.21:1 on `surface-base` and 11.52:1 on `bg-page`; a date 4.97:1 and 4.69:1 |
| `brand-primary` focus ring of the lead News and a News row, on `surface-base`; of the large Activity tile and a small card, on `bg-page`: measured at `d21049e` with `scripts/measure-focus-contrast.ts` at the five widths (§8.6, §8.10, #696) | under the ring 6.45:1; 6.09:1. Beside it, under 0.5 % of its neighbours are under 3:1, blended pixels at the fractional edges |
| `text-primary` (a chip's words) on `surface-soft`; on a text card's `bg-page` ground, `brand-dark` (the title), `text-primary` (the summary) and `text-secondary` (the Health Topic and the date): measured at `3269fad` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/homepage-health-contact.ts` at the five widths (§7.3, §8.8, #697) | 14.82:1; 11.52:1, 15.61:1 and 4.69:1 |
| On the Contact Summary's light green half, `brand-dark` (the heading, the telephone number, the clear button's words) and `text-secondary-on-soft` (the opening hours); on its white half, `text-primary` (the address) and `brand-dark` (the links): the same run, the clear button's words read inside its edge (§8.11, #697) | 10.01:1 or more (1,440 px) and 4.75:1 or more (320 px); 16.54:1 and 12.21:1 |
| `brand-primary` focus ring of a chip and a text card, on `surface-base`; of the Contact Summary's telephone number and buttons, on its light green half, and of its links, on `surface-base`: measured at `3269fad` with `scripts/measure-focus-contrast.ts` at the five widths (§8.8, §8.11, #697) | under the ring 6.45:1; 5.27:1 or more (320 px) and 6.45:1. Beside it, 1 % of its neighbours or less are under 3:1, blended pixels at a button's edge |
| On the light hero of the News lists, in both forms, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the lead, "ประเด็นสุขภาพ") and `brand-dark` (the H1); a chip's words; `brand-dark` (a title), `text-secondary` (a date, a Health Topic) and `text-primary` (the pager's number, an empty state's message) on `surface-base`: measured at `db73cc9` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/news-list.ts` at the five widths (§7.3, §7.9, #698) | 5.12:1 (1,024 px), 13.21:1 and 9.74:1 or more; 16.54:1, and the chosen chip's 12.21:1; 12.21:1, 4.97:1 and 16.54:1 |
| `brand-primary` focus ring on the News lists: of a breadcrumb link and a chip, on the hero; of the hero's card there; of a picture card and the pager's and the empty state's links, on `surface-base`: the same run, with `scripts/measure-focus-contrast.ts` (§7.3, §7.9, #698) | under the ring 5.14:1 or more; 1 to 2 % of the card's ring under 3:1, where a drawing lies over the card's corner; 4.31:1 or more. Beside it, 3 % of its neighbours or less are under 3:1, blended pixels at the fractional edges |
| On the light hero of a News item's page and of `/pages/{slug}`, in both forms, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the summary) and `brand-dark` (the H1); `text-secondary-on-soft` (the date), where `text-secondary` read 3.97:1; `brand-dark` ("เปิดภาพขนาดเต็ม") and a chip's words on `surface-base`: measured at `fac4097`, the date at `6fadfcd`, with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/news-page.ts` at the five widths (§9.3, §9.9, #699) | 5.14:1 (320 px), 13.43:1 and 9.73:1 or more; 4.52:1 or more (768 px and below); 12.21:1 and 16.54:1 |
| Under that hero, `text-primary` (the text), `brand-dark` (a heading, a small card's title, "ข่าวทั้งหมด") and `text-secondary` (the source, a card's date) on `surface-base`; on `bg-page`, `brand-dark` ("ภาพเพิ่มเติม") and `text-secondary` ("N รูป"): the same run (§9.3, §9.9) | 16.54:1, 12.21:1 and 4.97:1; 11.52:1 and 4.69:1 |
| `brand-primary` focus ring on a News item's page: of a breadcrumb link and a chip, on the hero; of the hero's picture, on its card; of a further picture, on `bg-page`; of a small card and "ข่าวทั้งหมด", on `surface-base`: measured at `fac4097` with `scripts/measure-focus-contrast.ts` at the five widths (§9.3, #699) | under the ring 5.16:1 and 5.32:1 or more; 6.45:1, with 1 to 2 % of it under 3:1, where a drawing lies over the card's corner; 6.09:1; 6.45:1. Beside it, 2 % of its neighbours or less are under 3:1, the drawing and blended pixels at the fractional edges |
| On the light hero of the Health Content list and of an item's page, in both forms, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the lead, the summary) and `brand-dark` (the H1); `text-secondary-on-soft` (the date and "ทบทวนล่าสุด"); a chip's words; `brand-dark` ("เปิดภาพขนาดเต็ม") on `surface-base`: measured at `1f17ba8` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/health-content.ts` at the five widths (§7.9, §9.14, #700) | 5.15:1 (1,024 and 320 px), 13.43:1 and 9.75:1 or more; 4.69:1 (768 px) and 5.08:1 or more; 16.54:1, and the chosen chip's 12.21:1; 12.21:1 |
| A text card's `text-secondary` (the Health Topic and the date), `brand-dark` (the title) and `text-primary` (the summary) on the list's `bg-page` cards; on the white ones at a page's foot; on `bg-page`, `brand-dark` ("ความรู้สุขภาพอื่น", "ความรู้สุขภาพทั้งหมด"); on `surface-base`, `text-secondary` (the source): the same run (§7.3, §9.14) | 4.69:1, 11.52:1 and 15.61:1; 4.97:1, 12.21:1 and 16.54:1; 11.52:1; 4.97:1 |
| `brand-primary` focus ring on the Health Content list and an item's page: of a breadcrumb link and a chip, on the hero; of the hero's picture, on its card; of a text card and the empty state's link, on `surface-base`; of a text card and "ความรู้สุขภาพทั้งหมด", on `bg-page`: the same run, with `scripts/measure-focus-contrast.ts` (§7.9, §9.14, #700) | under the ring 5.15:1 and 5.28:1 or more; 6.45:1, with 1 % of it under 3:1, where a drawing lies over the card's corner; 6.45:1; 6.09:1. Beside it, 2 % of its neighbours or less are under 3:1, the drawing and blended pixels at the fractional edges |
| On the light hero of the Activities list and of an Activity's page, in both forms, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the lead), `brand-dark` (the H1, when and where it was held) and `text-secondary-on-soft` ("เผยแพร่ …", the two facts' labels); on `surface-base`, `brand-dark` (the card's title, "ดูกิจกรรมนี้", "เปิดภาพขนาดเต็ม") and `text-secondary` (its date), and `brand-dark` on `accent-warm` ("ล่าสุด"): measured at `53ef28f` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/activities.ts` at the five widths (§7.9, §9.2, #701) | 5.15:1 (1,024 and 768 px), 13.35:1 (375 px), 9.67:1 (375 px) and 4.73:1 (768 px and below) or more; 12.21:1 and 4.97:1; 7.75:1 |
| Under that hero, on `surface-base`, `brand-dark` (a heading, a photo card's and a small card's title, "กิจกรรมทั้งหมด"), `text-secondary` (a card's date, place and story, "ผู้เข้าร่วม") and `text-primary` (the page's story, who took part, the pager's number); on `bg-page`, `brand-dark` ("ภาพกิจกรรม") and `text-secondary` ("N รูป", a caption); `brand-dark` on the control's `surface-base`: the same run (§7.3, §9.2) | 12.21:1, 4.97:1 and 16.54:1; 11.52:1 and 4.69:1; 12.21:1 |
| `brand-primary` focus ring on the Activities list and an Activity's page: of a breadcrumb link, on the hero; of the list's hero card and of the page's picture, on its card; of a photo card, a small card, "กิจกรรมทั้งหมด", the pager's and the empty state's links, on `surface-base`; of a photograph and the control under them, on `bg-page`: the same run, with `scripts/measure-focus-contrast.ts` (§7.3, §7.9, §9.2, #701) | under the ring 5.15:1 or more; 6.45:1, with 1 to 2 % of it under 3:1, where a drawing lies over the card's corner; 6.45:1, with under 0.5 % of a photo card's under 3:1 at 375 px, where it blends at a fractional edge; 6.09:1. Beside it, 2 % of its neighbours or less are under 3:1, the drawing and blended pixels at the fractional edges |
| On the light hero of the Announcements list, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the lead) and `brand-dark` (the H1); a chip's words. On a date-tile row, `surface-base`: `brand-dark` (the title), `text-primary` (its dates) and `text-secondary-on-soft` (its type, "ปิดแล้ว"); `brand-dark` (the day) and `text-primary` (the month and year) on the tile's `surface-soft`, and on a closed one's `surface-base`; `surface-base` on `brand-dark` ("เปิดอยู่") and `brand-dark` on `accent-warm` ("ยังไม่เปิด"): measured at `c652e61` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/announcements.ts` at the five widths (§7.3, §7.9, #702) | 5.38:1 (320 px), 13.99:1 (320 px) and 10.94:1 or more; 16.54:1, and the chosen chip's 12.21:1. 12.21:1, 16.54:1 and 5.92:1; 10.94:1 and 14.82:1, and 12.21:1 and 16.54:1; 12.21:1 and 7.75:1. On a row under the pointer, `bg-page`, by the token values: 11.52:1, 15.61:1 and 5.58:1 |
| `brand-primary` focus ring on the Announcements list: of a chip, on the hero; of the first row and the last, inside the row; of the empty state's link, on `surface-base`: the same run, with `scripts/measure-focus-contrast.ts` (§7.3, §7.9, #702) | under the ring 5.53:1, 6.22:1 and 6.45:1 or more. Beside it none of a row's neighbours is under 3:1, and 3 % of a chip's and the link's or less are, blended pixels at the fractional edges |
| In the Homepage's two groups of Announcements, on `surface-base`: `brand-dark` (a group's name, "ดูทั้งหมด", a row's title), `text-primary` (its dates); `brand-dark` (the day) and `text-primary` (the month and year) on the tile's `surface-soft`; `surface-base` on `brand-dark` ("เปิดอยู่") and `brand-dark` on `accent-warm` ("ยังไม่เปิด"): measured at `46481e5` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/homepage-announcements.ts` at the five widths (§8.7, #703) | 12.21:1 and 16.54:1; 10.94:1 and 14.82:1; 12.21:1 and 7.75:1 |
| `brand-primary` focus ring in those groups: of each group's link, on `surface-base`, and of the first row and the last, inside the row: the same run, with `scripts/measure-focus-contrast.ts` (§8.7, #703) | under the ring 6.45:1 and 5.94:1 or more; beside it under 0.5 % of a row's neighbours are under 3:1, blended pixels at the fractional edges |
| On the light hero of an Announcement's page, in both forms, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name) and `brand-dark` (the H1, a date); `text-secondary-on-soft` (a date's name, "ปิดแล้ว", "เผยแพร่ …"); a chip's words; `surface-base` on `brand-dark` ("เปิดอยู่") and `brand-dark` on `accent-warm` ("ยังไม่เปิด"): measured at `0bf8cd0` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/announcement-page.ts` at the five widths (§9.4, #704) | 5.14:1 (1,024 px), 13.43:1 (375 px), 9.75:1 (375 and 320 px) and 10.07:1 or more; 4.85:1, 4.85:1 (375 px) and 4.81:1 (320 px) or more; 16.54:1; 12.21:1 and 7.75:1 |
| In the card of its files, `brand-dark` (the heading) on `surface-base`; on a file row's `bg-page`, `text-secondary-on-soft` (the facts line) and `brand-dark` (the title); `brand-dark` (the kind) on the tile's `surface-soft`; `surface-base` on `brand-dark` ("ดาวน์โหลด"); `brand-dark` on `accent-warm` (a superseded Document's label). At the page's foot, `brand-dark` (the type's name, "ดูทั้งหมด") on `surface-base` and on `bg-page`: the same run (§7.3, §9.4, #704) | 12.21:1; 5.58:1 and 11.52:1; 10.94:1; 12.21:1; 7.75:1. 12.21:1 and 11.52:1 |
| `brand-primary` focus ring on an Announcement's page: of a breadcrumb link and a chip, on the hero; of a file row's title and button, on `bg-page`; of the foot's link, on `surface-base`, and of its first row, inside the row: the same run, with `scripts/measure-focus-contrast.ts` (§9.4, #704) | under the ring 5.15:1 and 5.12:1; 6.09:1; 6.45:1 and 6.09:1 or more. Beside it 3 % or less of a ring's neighbours are under 3:1 |
| On the light hero of the Documents list and of a Document's page, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the lead, the summary), `brand-dark` (the H1, a fact, a topic's link) and `text-secondary-on-soft` (a fact's label); a type's label; `brand-dark` on `accent-warm` ("ถูกแทนที่แล้ว", "หมดอายุแล้ว"); on the next one's `surface-base`, `text-primary` ("เอกสารฉบับถัดไป:") and `brand-dark` (its title): measured at `4ff1788` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/documents-pages.ts` at the five widths (§7.9, §9.5, #705) | 5.15:1 (375 px on the list, 768 px on the page), 13.43:1, 9.74:1 (375 px) and 5.01:1 (768 px) or more; 16.54:1; 7.75:1; 16.54:1 and 12.21:1 |
| In the hero's card on those pages, `surface-base`: `text-primary` (a field's label, the file's kind and size), `brand-dark` ("ไฟล์เอกสาร", "ล้างตัวกรอง") and `surface-base` on `brand-dark` ("แสดงผล", "ดาวน์โหลดเอกสาร"); in the unavailable notice, `surface-soft`, `brand-dark` (its first line), `text-secondary-on-soft` (its second) and `brand-primary` ("ติดต่อเรา"). On a file row's `surface-base`, and on its `bg-page` on `/pages/{slug}`, `text-secondary-on-soft` (the facts line, "ไฟล์ไม่พร้อมให้บริการ") and `brand-dark` (the title). On `bg-page`, `brand-dark` (the foot's heading, "ดูทั้งหมด"): the same run (§7.3, §7.7, §9.5, §9.9, #705) | 16.54:1, 12.21:1 and 12.21:1; 10.94:1, 5.30:1 and 5.78:1. 5.92:1 and 12.21:1, and 5.58:1 and 11.52:1. 11.52:1 |
| `brand-primary` focus ring on those pages: of a breadcrumb link and a topic's link, on the hero; of the next one's link, on `surface-base`; of a field, the button and "ล้างตัวกรอง" in the form, the download and a file row's title and button, on `surface-base`; of "ติดต่อเรา", on `surface-soft`; of "ดูทั้งหมด", and of a row on `/pages/{slug}`, on `bg-page`: measured at `4ff1788`, a topic's and the next one's at `86eaa23`, with `scripts/measure-focus-contrast.ts` at the five widths (§7.3, §7.7, §9.5, #705) | under the ring 5.15:1 and 5.53:1 or more; 6.45:1; 6.45:1; 5.78:1; 6.09:1. Beside it 3 % or less of a ring's neighbours are under 3:1, the link's own words and blended pixels at the edges |
| On the light hero of the Health Service Directory and of a Health Service's page, over its soft lights: `brand-primary` (a breadcrumb link), `text-primary` (its last name, the lead, the official name), `brand-dark` (the H1, a fact, an Area's link) and `text-secondary-on-soft` (a fact's label); `text-primary` on `surface-base` (a type's label); `brand-dark` on `accent-warm` (one out of service): measured at `7ca493c` with `scripts/measure-text-contrast.ts --all-text` and `scripts/screenshot-fixtures/health-services.ts` at the five widths (§7.9, §9.8, #706) | 5.15:1 (1,024 px), 13.35:1 (375 px on the list), 9.75:1 and 4.95:1 (768 px) or more; 16.54:1; 7.75:1 |
| On `surface-base` on those pages, in the hero's card, a directory row and the empty state's card: `text-primary` (a field's label, an address, the hours and the contact), `brand-dark` (the card's heading, a row's name, "เปิดแผนที่", "ล้างตัวกรอง") with `surface-base` on it ("ค้นหา", "ดูหน่วยบริการทั้งหมด"), and `text-secondary-on-soft` (the card's terms, a row's facts line and official name). On `bg-page`, `text-primary` (the line over the rows) and `brand-dark` (the foot's heading, "หน่วยบริการทั้งหมด"): the same run (§7.3, §7.7, §7.9, §9.8, #706) | 16.54:1, 12.21:1 and 5.92:1. 15.61:1 and 11.52:1 |
| `brand-primary` focus ring on those pages: of a breadcrumb link and an Area's link, on the hero; of a field, the button, "ล้างตัวกรอง", "เปิดแผนที่", a row's name and "ดูหน่วยบริการทั้งหมด", on `surface-base`; of a row that is one link, inside it; of "หน่วยบริการทั้งหมด", on `bg-page`: measured at `7ca493c` with `scripts/measure-focus-contrast.ts` at the five widths (§7.3, §7.7, §9.8, #706) | under the ring 5.15:1 and 5.41:1 or more; 6.45:1; 5.94:1 or more; 6.09:1. Beside it 3 % or less of a ring's neighbours are under 3:1, the link's own words and blended pixels at the edges |
| `accent-warm` on `surface-base` | 1.58:1: a fill or decoration, never text |
| `surface-base` (the lightbox's icons and counter) on their `text-primary` discs; on a button's `brand-primary` one under the pointer; `surface-base` (a failed picture's message) on the ground, `text-primary` at 95 %, over white, its lightest (§9.13) | 16.54:1; 6.45:1; 14.39:1 |
| `accent-warm` focus ring of the lightbox's buttons, inside their `text-primary` disc; inside the `brand-primary` one (§9.13) | 10.50:1; 4.10:1 |
| `status-error` (a refusal's message, the required mark, a refused field's edge) on `surface-base`; on `bg-page` | 6.57:1; 6.20:1 |
| `status-error` ("ส่งเรื่องไม่สำเร็จ") and `text-primary` (its sentence) on `status-error-soft`; `brand-primary` (the telephone's link) there | 6.05:1 and 15.22:1; 5.93:1 |

One alert colour, `status-error`, marks the Feedback page's refused fields and its failed send
(§9.12); there too the words state what happened, and the colour supports them. Every other status
is stated in text with colour in support.

## 4. Typography

- **Typefaces** (Feature 021 #693; spec #692 "Foundations"): Mitr at 500 and 600 for headings and
  titles, Anuphan at 400, 500 and 600 for every other text. A number inside a heading or a title is
  Mitr as its words are, and one that stands by itself, such as a date, a telephone number or a
  count, is Anuphan (Product Owner, 2026-12-27: #693 comment 8099701394). Both are self-hosted through Astro's Fonts API (`src/lib/typefaces.ts`,
  `astro.config.mjs`, `src/assets/fonts/README.md`), and no font request leaves the site. An `h1` to
  `h6` takes Mitr by itself; a title that is no heading, such as the site title or a Quick Access
  tile's label, takes `font-heading`. Until Mitr's files arrive its text shows in Anuphan.
- **Feature 021's scale** is §3.1's first table. A page takes it with its own ticket, and the
  Homepage has it in its hero, its section headings (§8, §8.1; #694), the Leadership strip, the
  Services and Quick Access (§8.4, §8.5, §8.11; #695), News and the Activities (§8.6, §8.10; #696), and
  Health Information and the Contact Summary (§8.8, §8.11; #697); `/news` and Health News have it
  since #698 (§7.9), a News item's page and `/pages/{slug}` since #699, whose body keeps
  `body-large` (§9.3, §9.9), the Health Content list and its pages since #700 (§7.9, §9.14), the Activities list and an Activity's page since #701 (§7.9, §9.2), the Announcements list since #702 (§7.9), the Homepage's Announcements since #703 (§8.7), an Announcement's page since #704 (§9.4), and the Documents list and a Document's page since #705 (§7.9, §9.5); the sizes below are of what waits for its ticket.
- **Headings:** the H1 in an inner page's light hero is `page-title` (§7.9), and a News item's, a Health Content's, an Activity's, an Announcement's and a Document's, whose title is a
  sentence, `page-title-44` (§9.2 to §9.5, §9.14). Another page's H1 is H3
  size below `sm`, H2 size from `sm` and H1 size from `lg`; the H1
  of a list page on the deep field (the Health Reports list
  among them) is `section-title` instead, under its label (§7.8). A Homepage section's H2 is `section-heading` (§8). The
  Homepage's H1, the site title, is out of sight: the hero's headline shows in its place (§8.1).
  The Leadership strip's H2 is `card-title`, its compact heading (§8.5). Keep the `h1` → `h2`
  → `h3` order whatever the visual size.
- **A size beyond the scale** is `section-title`, up to 42 / 54, a list page's H1 on the deep field
  (§7.8). The header's title scales with the window below 411 px (§7.4).
- **Copy:** concise, natural Thai. Dates and categories sit below the title in emphasis, wherever
  they come: on a Post page's header or hero the publication date, on the News lists'
  cards the publication date, with the Health Topic after it on Health News,
  on an Activity's cards and in its page's hero the Activity date, with the place after it on the list, and on a text card the Health Topic and the date, come before it, and Health Content's review date and the Health Topics of a News item or a Health Content after the summary; an Activity's page has its publication date over the title and when and where it was held under it, an Announcement's its types over the title and its state and dates under it, and a Document's its type over the title and its status, the next one and its facts under it (§7.3, §8.6, §8.10, §9.1 to §9.5, §9.14).
  Colour is never the only cue. No hard-coded dates, opening hours, news, phone numbers or service status.

### 4.1 Thai titles keep compound words whole

The dictionary the browser uses (ICU) splits Thai compound words, such as "เบา|หวาน",
"ความ|ดัน|โลหิต", "ปฏิบัติ|งาน" and "อำเภอ|สอง" (spec #144 "Problem Statement" and "Version-specific
evidence"). A title therefore keeps the words of a curated list on one line:

- **The list:** 75 words in `src/lib/thai-title.ts`: spec #144's 26, "ร้องเรียน" (spec #190
  "Thai-title word"), "เสนอแนะ" (#513 comment 7568283528, item 2), "สุขภาพ" (#696 comment
  8122510523, item 1), "ทันตกรรม" (#702 comment 8180236982), and "จัดซื้อ", "จัดจ้าง",
  "เฉพาะเจาะจง" and "ความคิดเห็น" (#703 comment 8184443850), and "จ้างเหมา", "สอบราคา",
  "ห้องประชุม", "ส่งเสริม", "คัดเลือก" and "ข้อเสนอ", seen broken on an Announcement's page (#704),
  and 33 the office's published titles use often, from "หน่วยงาน" to "ตรวจเยี่ยม", which joined in
  one step (Product Owner, 2026-12-30: #705 comment 8201292271), and "คณะทำงาน" and
  "ความครอบคลุม", seen broken on `/documents` (#705), and "ตั้งครรภ์", "บ้านกลาง", "ห้วยหม้าย", "โรงพยาบาลสอง" and "สะเอียบ", in the directory and on a Health Service's page (#706). "ที่เกี่ยวข้อง" joins them by the Product Owner's word, 2026-12-30 (#706 comment 8209719427, item 3).
- **A new word** joins in the ticket that needs it, without an ask, when it was seen broken inside on
  a rendered page, has at most 15 characters, and at every title size is no wider than the widest
  word on the list (`node scripts/thai-title-widths.ts`). The pull request names the word and the
  page. Any other word is asked (Product Owner, 2026-12-29: #703 comment 8186308163).
- **Matching:**
  - the longest listed word wins at each place ("ความดันโลหิตสูง" over "ความดันโลหิต"), so
    "ประจำวันที่" keeps "วันที่" and a line can break before it;
  - every occurrence is kept;
  - two listed words side by side stay two runs, so a line can still break between them;
  - a listed word is 1 to 15 characters (Unicode code points), so it fits the narrowest card
    column; an empty or longer word is refused.
- **Rendering:** `src/components/ThaiTitle.astro` renders a kept run as a `whitespace-nowrap`
  span. The text is unchanged, so copied text and search read the title as written.
- **In a narrow window:** under 14 rem, which on a phone only a visitor's larger text size makes it (320 px at 200 %
  is 10 rem), a kept word may break on every page, so that it does not carry a title past the window (#705). A title in
  a narrow column says at its own section where it breaks earlier.
- **Where it applies:** every page's H1, every section heading (a rich-text body's own headings
  excepted), every card and row title, the Featured title, and the site title in the header and
  the footer.
- **Where it does not:** body text, summaries and labels, such as the pages under a menu's entry (the
  entry itself is an H2 and keeps its words, §7.4), the breadcrumb, the MOIT page's table of
  contents, Evidence pills, eyebrows, meta lines and link labels.
- **The header:** the site title uses the space beside the logo, before the search link and the
  menu's button, at §7.4's size. Its line count depends on the configured title, logo and tagline;
  it has no fixed line count. ThaiTitle still keeps listed words whole, in a window of 14 rem or more.
- **Rejected** (spec #144): `word-break: keep-all`, which in Thai breaks only at spaces and
  overflows; `text-wrap: pretty` alone; a word joiner, which would end up in copied text and in
  search; a segmentation library, a new dependency.

Its limits are in §10.

## 5. Iconography — mandatory no-emoji rule

**No emoji, text glyphs or Unicode arrows as UI icons**, and no symbol pretending to be an official
logo. The icons are Lucide's (`@lucide/astro`, `docs/agents/lucide-astro-1.59.0.md`), each from its
own module.

- **Sizes by role** (Product Owner, 2026-10-31: #105 comment 6536890963): 16 px for a direction
  icon beside label or small text (onward and external links, pagination, the breadcrumb); 20 px
  for an icon that shows the action itself at the start of its button (the menu, a download), and
  for the `list-checks` before "สารบัญ" in a MOIT's table of contents (P3 B, §9.11);
  24 px on a card (the catalog's card's icon in its tile). The lightbox's
  round buttons hold 20 px icons, `x`, `zoom-in` or `zoom-out`, and `chevron-left` and
  `chevron-right`, which go from photo to photo, not to a page (§9.13). "เปิดภาพขนาดเต็ม" in the hero of an
  item's page has a 20 px `search`, a magnifier, before its words, since it leads to no page (§9.3; #699).
- **Direction:** an onward link on this site ends in `chevron-right`, and a link that leaves it in
  `arrow-up-right` (Product Owner, #51 comments 6536026977, 6536052180). On the Homepage a section
  heading's link, a group of Announcements' (§8.7) and a card take `arrow-right` instead (Product Owner,
  2026-11-11: #241 comment 6791096480, item 1): 16 px in the heading's link and in the links on the deep field (`FieldLinks`) under `/services`' lead and under the 404 page's search pill, 20 px in the search
  pill's submit button (§7.8, on `/search` and the 404 page), after "อ่านรายละเอียด" or "ดูกิจกรรมนี้" on a hero's card (§7.9, §8.1), in the white circle on a card with a drawing (§8.4), on the catalog's card (§7.3) and in the circle at the end of a Health Report's and a search result's row (§7.3), and at the end of the Contact Summary's two buttons (§8.11). A text card has none (§7.3). In the Contact Summary a row opens with a 20 px icon that stands for its name: `map-pin`, `mail`, and one `globe` for all the official channels. A Quick Access tile holds a drawing (§5.1) and no arrow of its own but, to another website, a 16 px `arrow-up-right` after its label (§8.11). The search pill's field, and the hero's search (§8.1), open with a 20 px `search`
  icon, and a section heading's tile holds a 24 px icon; so does the tile that stands in for a picture on the Homepage, on a list's card and at a page's foot, `newspaper` for a News and `camera` for an Activity (§7.3); in a
  list heading's tile `search` on `/search` and `search-x` on the 404 page (§7.8), and so does a row's light tile, its icon in `brand-primary` (§7.3; Feature
  014 #418): a Document row's file tile on the About Document pages, with `file-text`, a Health Service row's
  tile under a Service, with `hospital`, whose
  "เปิดแผนที่" opens with a 20 px `map-pin` and ends in the 16 px `arrow-up-right` (§7.3; Feature
  011 #341), and a Health Report row's tile on `/health/reports`, with `file-chart-column`, whose
  round arrow holds a 20 px `arrow-right` (§7.3; #342), and a search
  result's row's tile on `/search`, with its kind's list heading icon (`message-square` for News,
  `heart` for an Activity, `file-text` for an Announcement, `users` for a Service, `hospital` for a
  Health Service, `heart-pulse` for Health Content, `file-chart-column` for a Health Report,
  `folder-open` for a Document, `shield-check` for a MOIT) or `info` for a Basic Page, which has no
  list, a reserved one under `/about` too (`src/lib/search-matcher.ts` `KIND_ICONS`), and the same
  round arrow (§7.3; Feature 015 #434). The catalog's card shows the Service's icon (below). A file row's tile holds the file's kind in words, with no icon (§7.3; Product Owner,
  2026-12-29: #704 comment 8187103682, item 4). A directory row's holds the 24 px `hospital` in `brand-dark`, "เปิดแผนที่" there and on a Health Service's page the 20 px `map-pin` and the 16 px `arrow-up-right` around its words, and "ค้นหา" in the directory's form the 20 px `search` (§7.3, §7.7, §9.8; #706).
- **Service icons** (Product Owner, 2026-11-12: #248 comment 6826430670): the tile of the Service
  catalog's card shows the icon staff chose for the Service in the Service editor (`ServiceIcon`),
  and the Homepage's card the drawing of the same choice (§5.1). Without a choice it shows the standard icon, `hand-heart`,
  and so does a Service whose stored name the set no longer has. The set is fixed at 18, and the
  editor offers each by a Thai name for its picture, which is the stored value
  (`src/lib/service-icon.ts`, the Service `icon` field in `seed/seed.json`):

  | Name in the editor | Lucide icon |
  | --- | --- |
  | มือประคองหัวใจ (the standard icon) | `hand-heart` |
  | ข้อความแจ้งเตือน | `message-square-warning` |
  | ตาชั่ง | `scale` |
  | หลอดไฟ | `lightbulb` |
  | เครื่องหมายคำถาม | `circle-question-mark` |
  | หัวใจและชีพจร | `heart-pulse` |
  | ใบไม้ | `leaf` |
  | เม็ดยา | `pill` |
  | เอกสาร | `file-text` |
  | กลุ่มคน | `users` |
  | ลูกโลก | `globe` |
  | เข็มฉีดยา | `syringe` |
  | โล่ | `shield-check` |
  | หูฟังแพทย์ | `stethoscope` |
  | เด็กเล็ก | `baby` |
  | โทรศัพท์ | `phone` |
  | แผ่นรายการ | `clipboard-list` |
  | โทรโข่ง | `megaphone` |
- **Accessibility:** an icon is decorative. Lucide hides it from assistive technology, the text
  names the link or button, and an icon-only action has an accessible name. Every icon takes
  `shrink-0`, and its colour is a token through `currentColor`.
- `tests/node/public-icons.test.ts` checks the mechanics: no typed mark or hand-drawn `<svg>` but
  the drawing components' (§5.1), and each icon from its own module at 16, 20 or 24 px with
  `shrink-0`.

**A logo is not an icon.** The header's logo is the site setting's file (Admin → Settings), and
production sets the office's approved file: the MOPH emblem, as the legacy site shows it (grill of
2026-11-04, Q5). Until one is set, the header shows a decorative placeholder mark.

### 5.1 Drawings

A drawing is a friendly picture beside the words (Feature 021 #694; spec #692 "Illustrations"),
where an icon is a sign on a control or a fact.

- **The drawing components are the one place the site draws an `<svg>` by hand:**
  `src/components/drawings/`, one component for each drawing over the frame they share,
  `Drawing`. Only what a page shows is there: the 25 of the two tables below, the heroes' `heart`,
  `leaf`, `shield`, `megaphone` and `syringe` among them, and a Basic Page's `document`, `care` and `people` (§7.9, §8.1, §9.9), with the wave the hero's band ends in
  (`HeroWave`) and the one across a card with a drawing (`CardWave`; §8.4). `ChosenDrawing` shows
  one by its name.
- **One style:** a square of 120 units; `brand-dark` lines, 2.6 px wide at any size with round
  ends, over shapes in `surface-base` and in the tokens' tints (`accent-warm`, `sky`, `peach`,
  `sage`, `surface-soft`, `plain-visual-to`) set a little to one side; the syringe's dose is
  `brand-primary`. A drawing holds no colour of its own.
- **Decoration:** a drawing says nothing the text beside it does not, so it is hidden from
  assistive technology, takes no pointer events and reaches no word. It prints.
- **Motion:** a part of a drawing may play one round: in the hero as the page opens, and on a card
  or a tile when the pointer comes over it or the keyboard's focus reaches it (§8.12). `people`,
  `scale` and `clipboard` have no such part and stand still, as in the accepted prototype.
- **Which drawing a card shows** (`src/lib/drawing-choice.ts`; spec #692 "New rules" 7, comment
  8063394880; #695) follows what staff already keep, and no field is added for it.
  - A Service's card goes by the icon name chosen in the editor: มือประคองหัวใจ `care`,
    ข้อความแจ้งเตือน `complaint`, ตาชั่ง `scale`, หลอดไฟ `bulb`, เครื่องหมายคำถาม `question`,
    หัวใจและชีพจร `heart`, ใบไม้ `leaf`, เม็ดยา `pill`, เอกสาร `document`, กลุ่มคน `people`, ลูกโลก
    `globe`, เข็มฉีดยา `syringe`, โล่ `shield`, หูฟังแพทย์ `stethoscope`, เด็กเล็ก `baby`, โทรศัพท์
    `phone`, แผ่นรายการ `clipboard` and โทรโข่ง `megaphone`. Without a choice, or with a name the set
    no longer has, it is `care`.
  - A Quick Access tile goes by the address it leads to, the most specific first. A section's
    address counts with every address under it: `/ita` `ita`, `/documents` `folder`,
    `/announcements` `megaphone`, `/news` `news`, `/activities` `camera`, `/services` `care`,
    `/health-services` `station`, `/health/content` `book`, `/health/reports` `chart`, `/about`
    `people` and `/contact/feedback` `complaint`. `/health` (`heart`) and `/contact` (`phone`)
    count alone. Any other page of the site is `document`, the Songhealth Data Center `chart` and
    any other website `globe`.
- `tests/node/public-icons.test.ts` fails an `<svg>` drawn by hand or imported anywhere else, and
  a drawing with a colour outside the tokens or in sight of assistive technology.

## 6. Layout, breakpoints and spacing

- **Mobile-first**, with the same routes and content at every width; phones show them more
  compactly (`04` §15, §8.2).
- **Breakpoints:** Tailwind's own, and one of the site's own, `wide`, at 1,100 px (spec #692,
  confirmation 1; #693).
  - below `sm` (640 px): phones;
  - `sm`, from 640 px: wider phones and tablets. On the Homepage the Featured card holds its
    picture beside its words (§8.1), and the Services and the small Activity cards go two to a
    row, as a list's picture cards do, each with its picture above its words (§7.3), and a pager's
    links share one row with its number (§7.9). On the light hero a breadcrumb under three ancestors takes one line (§7.5). On a News item's page "ภาพเพิ่มเติม" goes three to a row
    and "ข่าวล่าสุด" two (§9.3), and so do "ภาพกิจกรรม", which then folds after nine photographs and not eight, and "กิจกรรมล่าสุด" on an Activity's (§9.2). A photo card shows the first two lines of its story (§7.3). A file row has its button at its right, where below it the button runs across the row (§7.3; #704), and a directory row "เปิดแผนที่", which is under the words below it (#706). The field under a list's heading or a post's header has the small
    glow in its corner (§7.8, §9.1); a row's light tile
    (a Document row's, a MOIT's, a Health Service row's and a Health Report row's) grows from 68 to
    92 px and its radius from 14 to 18, and the row's name
    or title from body to body-large size, and a Health Report row shows its summary and its round
    arrow (§7.3);
  - `md`, from 768 px: 24 px gutters, the tagline in the header, the menu's panel in three
    columns (§7.4), and text cards two to a row (§7.3), the Homepage's with their dates and summaries (§8.8);
  - `lg`, from 1,024 px: desktop, with the two-column
    layout of a MOIT page and its table of contents and, on the Homepage, up to
    three Services and four Quick Access tiles to a row (§8.11), the Contact Summary's two halves side
    by side (§8.11), an inner page's hero with its card beside its words, and a list's picture cards and photo cards three to a row (§7.3, §7.9), the lead News beside its rows and the large Activity tile beside its small cards, the two groups of Announcements side by side (§8.7), a News item's words beside its
    picture and "ข่าวล่าสุด" four to a row (§9.3), an Activity's page the same (§9.2), an Announcement's words beside the card of its files (§9.4), a Document's beside its file's (§9.5), a Health Service's beside its place and contact (§9.8), the Documents list's and the Health Service Directory's beside their form (§7.9), a Health Service's Services three to a row (§9.8), and the hero's words beside the
    Featured card, or with nothing Featured the drawings around them (§8.1 to §8.11). The field under a list's heading has its ring
    (§7.8), a Document row's download and a Health Service
    row's "เปิดแผนที่" sit beside its text at the row's right, where from `sm` to `lg` each is
    under the text at its start and below `sm` across the row (§7.3).
  - `wide`, from 1,100 px: 40 px gutters, the menu's panel in six columns (§7.4), a Homepage
    section's widest space (§8) and the Leadership strip in one row (§8.5).
  - `xl`, from 1,280 px: the Featured card's picture takes up to 340 px and the headline beside it
    its full size (§8.1).
  - One control has a threshold of its own: from 360 px the menu's button shows its word (§7.4).
- **Widths checked:** 1,440 px (desktop), 375 px (a common phone) and 320 px (reflow, WCAG 2.2
  SC 1.4.10). A rule from a breakpoint is checked on both sides of it, as at 1,023 and 1,024 px
  (CODING_STANDARDS "Tests"). The Homepage and the shell are also measured and captured at
  1,024 and 768 px, the five widths of Feature 008 (spec #239 "Testing Decisions"; §8.2), and so
  are Feature 009's to Feature 013's pages (spec #280, spec #311, spec #338, spec #365 and spec
  #392 "Testing Decisions"; §7.8).
- **Container:** the 1,200 px content column, centred (`page-container`), with a gutter of 16 px,
  24 px from `md` and 40 px from `wide` (Feature 021 #693), so a 1,440 px window has 120 px either
  side. The gutter is in px: a larger browser text size leaves the text its room.
- **Spacing:** the 4/8/12/16/24/32/48/64/80 px rhythm. A Homepage section under the hero has 36 px
  above and below it, 64 px from `md` and 80 px from `wide`; the Leadership strip has 20 px, and
  32 px from `md` (§8, §8.5).
- No horizontal carousel for primary content and no fixed-height text container: Thai text, 200 %
  zoom and changed text spacing reflow.

## 7. Components

### 7.1 Shared components

Pages reuse the shared pieces in `src/components/` (CODING_STANDARDS "Public pages"). The ones
this document names:

| Area | Components |
| --- | --- |
| Shell | `src/layouts/SiteLayout.astro`: the header with the identity (`SiteLogo`), the search link and the menu's button with its panel; the footer; `OfficeCall`, Office Contact's telephone number and opening hours in the panel's foot (§7.4) |
| Headings | `InnerHero`, the light hero of an inner page, on the Homepage's `HeroBand`, with `HeroCard`, the white card of one item, which the Homepage's hero has too (§7.9, §8.1; Feature 021 #698), and `HeroPicture`, the white card of an item's own picture (§9.2, §9.3, §9.14; #699 to #701), each with its two drawings, `HeroCardDrawings`, which every card of a light hero has; `HeroDetailsCard`, the card of an item's details, such as an Announcement's files, a Document's file or a Health Service's place and contact (§9.4, §9.5, §9.8; #704 to #706); `HeroFacts`, when and where in an Activity's hero, an Announcement's dates in its and a Document's and a Health Service's facts in theirs, and the counts in the Health Service Directory's (§7.9, §9.2, §9.4, §9.5, §9.8); `HeroLabel`, what kind of thing an item is, in a white label over its title (§9.5, §9.8; #706); `HeroSpacer`, the room before the footer where nothing follows a hero (§7.9); `SectionTitle`, a section's heading in Feature 021's look (§8); `SectionHeading`, Feature 008's, on the pages that wait for their ticket (§7.8); `ListHeading` on its `DeepField` with `ListBody` after it (and a MOIT's header, §9.11), or with `overEdge={false}` and nothing over the field's edge (`/contact` without Office Contact, §7.8, §9.10; `/search` before a search, §7.8), its lead left out on `/search` after a search and the search pill in its slot (§7.8, Feature 015 #433), and without a breadcrumb on the 404 page, the search pill and `FieldLinks` in its slot (§7.8, #435); on the Feedback page with the handling pill in its `under-lead` slot (§9.12, Feature 018 #513), `ThaiTitle` |
| Cards | `SmallCard` over `CardPicture`, a News' or an Activity's picture, date and title (the Homepage's News rows and Activities, §7.3, and "ข่าวล่าสุด" and "กิจกรรมล่าสุด" at the foot of a News item's and an Activity's page, §9.2, §9.3), `TextCard`, a card of words alone, in `HealthContentCards` (the Homepage's Health Content, §7.3, §8.8, the Health Content list's, §7.9, and those at the foot of a Health Content page, §9.14; #700), `PictureCard` over `CardPicture`, a list's picture, date and whole title (the News lists, §7.3; Feature 021 #698; the other lists of pictures with their tickets), `PhotoCard` over `CardPicture`, a 3:2 photograph with its date, place, title and story (the Activities list, §7.3; #701), `ServiceCard`, a card with a drawing (the Homepage's Frequently Used Services, §8.4, and a Health Service's "บริการที่ให้", §9.8; #706; the other pages with their tickets of Feature 021), `HomeServiceCard` (the Service catalog, and with a destination in place of a Service, `/health`'s and `/about`'s cards with `DestinationIcon`, Feature 014 #420, §7.3), `HomeQuickLink` (the Homepage's Quick Access tile, §8.11), `ItaYearCard` (a fiscal year's card on the ITA landing, §8.3), `LeaderCard` (`/about/leadership`, §7.3), `UnitPanel` (an organizational unit's panel with its people's rows, `/about/personnel`, §7.3), `SoftTile` (the 40 px `surface-soft` tile that heads a unit's panel and a MOIT's Requirement card, §7.3, §9.11), `OfficeContactDetails` (Office Contact's card on `/contact`, a row per detail with its icon, §9.10, and with `other` the same rows without the card under the Feedback page's "ติดต่อทางอื่น", §9.12); a person's picture in its circle, `PersonPicture`, with a ring on `LeaderCard` and `UnitPanel` (§7.3) and without one in the Homepage's Leadership strip (§8.5), and a person's public contact, `PublicContact`, which `LeaderCard` and `UnitPanel` share |
| Homepage | `HomeHero` on its `HeroBand`, with `HeroSearch` and the drawings (§8.1; Feature 021 #694); `HomeLeadershipStrip` (§8.5; #695); `HomeNewsLead`, the lead News (§8.6; #696); `HomeActivityTile`, the large Activity tile (§8.10; #696); `HomeAnnouncementGroup`, a group of Announcements (§8.7; #703); `HomeContactCard`, the Contact Summary's panel (§8.11; #697); `SectionTitle`, a section's heading in Feature 021's look (§8) |
| Drawings | `src/components/drawings/`: a component for each drawing over `Drawing`, `HeroWave` and `CardWave`; `ChosenDrawing`, the drawing of a name (§5.1, §8.1, §8.4) |
| Search | `SearchPill`, the white search pill on the deep field, `/search`'s and the 404 page's, each with its own placeholder (§7.8; Feature 015 #433, #435) |
| Fields | `DeepField`: the deep green field under a list's heading (§7.8) and under a page's header (§9.1): a Health Report's (§9.6), a Service's (§9.7), `/about/organization`'s (§9.9), and `/about`'s, a list's field under a Basic Page's header (§9.9), and a MOIT's page, its body over the field's edge in `ListBody` (§9.11) |
| Posts | `StoryText`, the white section of an item's text in one centred column, `MorePictures`, "ภาพเพิ่มเติม", and `LatestAtFoot`, "ข่าวล่าสุด" and "กิจกรรมล่าสุด" (a News item's page, §9.3, and an Activity's, §9.2, and `StoryText` a Basic Page, §9.9, a Health Content page, §9.14, and an Announcement's, §9.4; Feature 021 #699 to #701, #704); `AnnouncementsAtFoot`, the others of an Announcement's type (§9.4; #704), `DocumentsAtFoot`, those of a Document's type and fiscal year (§9.5; #705), and `HealthServicesAtFoot`, those of a Health Service's first Area (§9.8; #706); `OtherHealthContent`, "ความรู้สุขภาพอื่น" (§9.14; #700); `ActivityPhotos`, "ภาพกิจกรรม" (§9.2); `PostHeader`, `RichText`; `Lightbox`, the script and the icons with which the photos, the post's picture and a News' further pictures open over the page (§9.13; Feature 019 #552); `CardOverField`, a Health Report's and a Service's page under a Post page's header (§9.1, §9.6, §9.7), with `FileBlock`, the file first in the card of a Health Report's page (§9.6); `BasicPageContent`, the Basic Page on `/about/organization`, its header and text in `TextUnderField`, and `BasicPageText`, its body and related Documents, which `/about` shares after its tiles; `PostHeader` heads `/about` too, on a list's field (§9.9), and a MOIT's page, on its own `DeepField` with `ListBody` after it, with "MOIT n" opening its H1 and the H1 no larger than H2 size (§9.11) |
| Forms | `FeedbackForm`, the Feedback page's form in its card over the field's edge, with the type picker's radio tiles, the fields, the refusals and the failed send's alert; `FeedbackSent`, its sent state, with the Reference number's copy button and its inline script (§9.12; Feature 018 #513, #515) |
| Chips | `Chip`, Feature 021's: a pill link of one choice, on the Homepage's Health Information (§8.8; #697), and with a chosen state in `ChipRow`, a row of them in an inner page's hero (the News lists, §7.9; #698; the Health Content list, §7.9, #700; the Health Topics of a News item, §9.3, #699, and of a Health Content, §9.14, #700; the types on the Announcements list, §7.9, #702, and of an Announcement, §9.4, #704; the other lists with their tickets) |
| Links | `ListLink`, the link to a list from the part of a page that shows some of it, in `SectionTitle`, in the Leadership strip and in a group of Announcements (§8, §8.5, §8.7), and at the foot of an Announcement's page (§9.4); `ActionLink` (buttons; with `arrow`, semibold with a 16 px `arrow-right`, `/contact`'s routes, §9.10, and the Feedback page's "กลับหน้าติดต่อเรา", §9.12), `PillLink`, the filled link of the pager and the empty state on a list with the light hero (§7.9; #700), of a file row's download (§7.3; #704) and of the one on a Document's page (§9.5; #705), in the look the button of `HeroFilterForm` shares (`src/lib/pill.ts`); `Pager`, the pager there (§7.6, §7.9; #698), `Pagination`, the other lists', `Breadcrumb`; `FieldLinks`, the underlined links on the deep field under `/services`' lead and under the 404 page's search pill (§7.8; Feature 015 #435); `ContentLink`'s `compact` form, `/contact`'s pills (§9.10) and the Contact Summary's official channels (§8.11) |
| Lists | `NewsListPage`, what `/news` and Health News share (§7.9; Feature 021 #698); `EmptyPanel`, the empty state on a list with the light hero (§7.9; #698), in the place of `EmptyState`, the others'; `DateTileRow`, an Announcement's row on `/announcements`, on the Homepage and at the foot of an Announcement's page (§7.3, §8.7, §9.4; #702 to #704), with `AnnouncementStatePill`, its state, which the page's hero has too, a `StatePill` as a Document's status is (§9.5; #705); `FileRow`, a Document in a row on `/documents`, in the card of an Announcement's page, at the foot of a Document's page and in a Basic Page's related Documents (§7.3; #704, #705), with `FileKind`, its tile; `HealthServiceRow`, a Health Service in a row on `/health-services` and at the foot of a Health Service's page, with `MapLink`'s `place` (§7.3; #706); `FactsLine`, the line of facts over the name in both rows; `HeroFilterForm`, the filter form in a light hero's card (§7.7; #705, #706), and `FilterForm`, that of the lists on the deep field; `DocumentDownloadRow`, the Document row on the About Document pages and in a Service's related Documents (§7.3, §7.8, §9.7), with `FileTile` and `FileDownloadLink`, which a Health Report's page has through `FileBlock` (§9.6); `HealthServiceMapRow`, the Health Service row under a Service's "หน่วยบริการสุขภาพที่ให้บริการนี้", with `MapLink`'s row pill (§7.3, §9.7), until that page's ticket; `HealthReportRow`, the Health Report row on `/health/reports` (§7.3); `SearchResultRow`, a search result's row on `/search`, the Health Report row's with a result's content (§7.3, §7.8; Feature 015 #434); `LinkRow`, the row that is one link with its round arrow, which `HealthReportRow` and `SearchResultRow` share, each with its own tile and text (§7.3; #434); `ItaMoitRow`, a MOIT's row on a fiscal year's page (§8.3); `RequirementCard`, a MOIT's Requirement card, and `MoitNeighbours`, the links to the MOITs before and after it, on a MOIT's page (§8.3, §9.11); `RowTile`, the light row tile of 68 px and 92 px from `sm` on flat `surface-soft`, which `FileTile`, `ItaMoitRow`, `HealthReportRow`, `HealthServiceMapRow` and `SearchResultRow` share, each with its own lines (Feature 014 #418; Feature 015 #434); `RelatedDocuments` |

### 7.2 Component rules

- Native `<a>` for navigation and `<button>` or `<summary>` for actions; a real focus order.
- **News and Announcement:** News is editorial and leads with its headline; an Announcement states
  its current relevance. Both link to their canonical page.
- **Health knowledge** reads differently from action links and from Health Reports.
- **Quick Access** links to existing pages of the site and to other websites (§8.11), curated in
  the CMS: no second sitemap.
- Hover is an enhancement: a link is understandable without it.
- Loading, empty, expired, failed and unavailable states never render a dead link.
- A section with nothing to show is left out or compacted, never filled with placeholder content.

### 7.3 Cards and their pictures

- **Whole-card navigation** (#193; Product Owner, #190 comment 6707205912): the Service card
  (the Homepage's, §8.4, and the catalog's, on `/health` and `/about` too), as every card of an item but the hero's (§7.9), has one native link named by
  its title alone. The
  picture/fallback, icon, metadata, summary and padding all open its original destination.
  H2 titles on lists, H3 under Homepage sections and H4 under a Homepage group's own H3 (§8.7) name a full-surface native link through
  `aria-labelledby`. Other content stays outside the link's visible label and remains readable,
  with no nested anchors or another focus stop. Enter, modified clicks and new-tab actions work.
- **Interaction:** each card keeps its own: the Homepage's Service card (§8.4), the catalog's (below), the lead News, a News row, a small card, a picture card and a photo card (§7.3, §8.6), the large Activity tile (§8.10), a text
  card (§7.3) and multi-action cards. No card has a hover ring:
  the catalog's own Service card, with its 2 px `brand-primary` ring under the pointer, left with
  Feature 011 #340.
- **The Service catalog's card** (`HomeServiceCard`; Feature 011 #340; spec #338 "The Service
  catalog", decisions 13, 20 and 21) keeps Feature 011's look until the catalog's ticket of
  Feature 021:
  - It is white, radius 22, 144 px high or more from `sm`, with 24 px of padding (16 px below
    `sm`); at rest it has the `card` shadow and under the pointer `deep`, as the lists' cards. It
    holds the Service's icon (§5), 24 px, in a `surface-soft` tile of 56 px (48 px below `sm`), the
    name as an H2 at 18 / 30 semibold, the summary at 14 / 22 in `text-secondary-on-soft`, clamped
    to three lines and hidden below `sm`, and a 20 px `arrow-right`. A `surface-soft` circle shows
    in its lower right corner, and the summary can lie over it, where `text-secondary` read
    4.45:1.
  - One link named by the Service's name covers the card.
  - Under the pointer the card and its circle turn `brand-primary`, its name, summary and arrow
    `surface-base`, and its tile `accent-warm` with a `brand-dark` icon. Without a reduced-motion
    preference the card also rises 8 px inside its place, the tile turns, and the circle grows.
  - The focus ring lies inside the card's edge, on the card's own white: `brand-primary` on the
    white card, and `accent-warm` while the card is `brand-primary` under the pointer. Under forced
    colours the card keeps a 1 px edge.

  `/services` lays the cards in a plain grid, three to a row from `lg`, two from `sm`
  and one below at any count from one to twelve, 20 px apart from `sm` and 12 px below, without
  the Homepage's rule for four (§8.4); each card reveals as it comes into
  the window (§8.12). The cards follow the filter form over the field's edge (§7.8), and their
  focus ring lies on the card's white, inside its edge, so it needs no band.
- **`/health`'s and `/about`'s cards** (Feature 014 #420; spec #417 "The cards", decisions 4 to 8
  and 14) are the catalog's card whole, each with a destination in place of a
  Service: its address; its name as the H2; its page's heading icon in the tile (`DestinationIcon`:
  `heart-pulse` for ความรู้สุขภาพ, `file-chart-column` for รายงานสุขภาพ, `user-round` for ผู้บริหาร,
  `users-round` for บุคลากร, `scroll-text` for นโยบาย, `clipboard-list` for แผนงาน, `chart-column`
  for ผลการดำเนินงาน, and `network` for โครงสร้างองค์กร, whose page has no heading icon); and from
  `sm`
  the lead its page opens with as the summary (`src/lib/health.ts`, `src/lib/about.ts`), for
  โครงสร้างองค์กร the published `organization` Basic Page's summary and none while that page is not
  published or gives none. In today's order to today's addresses, over the field's lower edge
  (§7.8): `/health`'s two one to a row below `sm` and two from `sm`, `/about`'s six one to a row
  below `sm`, two from `sm` and three from `lg` (§9.9), 12 px apart below `sm` and 20 px from
  `sm`; each card reveals as it comes into the window and shows whole while it holds the
  keyboard's focus (§8.12). Their focus rings lie on the card's white, inside its edge, where the
  first row meets the field too, so they need no band. A summary longer than three lines is cut at
  the third, as the catalog's: `/health`'s two at 640 px and its reports' at 768 px too (#693). At `2b70970` (#420), `--all-text --fold`
  at the five widths read each name 16.54:1 and each summary 5.07:1 at its lowest (768 px on
  `/health`, 1,024 px on `/about`, over the corner circle), as the prototype did (§9.9).
- **The date-tile row** (`DateTileRow`; Feature 021 #702; spec #692 "Shared pieces"), an Announcement on
  `/announcements`, in a group's panel on the Homepage (§8.7; #703) and at the foot of an Announcement's page (§9.4; #704). The rows lie in one white panel, radius 24 with the
  `soft` shadow, a 1 px `border-default` line between two of them, and a 1 px edge around the panel
  under forced colours. A row has 14 px over and under its parts and 16 px at its sides, 16 and 24 px
  from `md`, and holds, centred on each other:
  - **the tile,** 60 px wide and high at least, radius 16, on `surface-soft`: the day of the date the
    list orders by in `tile-day`, `brand-dark`, over the month and the year in `tile-month`,
    `text-primary`. A closed Announcement's is `surface-base` with a 1 px `border-default` edge. It
    widens only when the visitor's own text spacing needs it (SC 1.4.12). It is read by assistive
    technology, since the row says the date nowhere else;
  - **the title,** 16 px from the tile and 20 px from `md`: an H2, on the Homepage an H4 and at a page's foot an H3, in
    `small-card-title`, `brand-dark`, whole at every length;
  - **the state,** 6 px under the title, when the Announcement has an open or a close date: a pill
    without a dot in `14` at 600, then its dates, 12 px apart. "เปิดอยู่" is `surface-base` on
    `brand-dark`, with "ปิดรับ" and the date at 600; "ยังไม่เปิด" is `brand-dark` on `accent-warm`,
    with "เปิดรับ" and, when there is one, "ปิดรับ"; "ปิดแล้ว" has no fill, its edge and words
    `text-secondary-on-soft`, with "ปิดรับ" (Product Owner, 2026-12-29: #702 comment 8177526607, item
    1). A date keeps one line;
  - **the type,** where the list asks for it: the first `announcement_type` term in plain words, `14` in
    `text-secondary-on-soft`, in a column of 128 px at the right, 32 px from the title, from `md`, and
    2 px over the title below it. A row without a type has no empty column.

  One link, named by the title, covers the row. Under the pointer and on the keyboard's focus the row is
  `bg-page` and its title has a 2 px underline; nothing moves. The focus ring, 3 px wide, lies inside the row along
  its edge, since the panel clips its corners. In a panel narrower than 14 times the visitor's text size, as a
  phone's is with text at 200 %, the tile stands over the words.
- **The file row** (`FileRow`; Feature 021 #704, #705; spec #692 "Shared pieces"), a Document on `/documents`
  (§7.9), in the hero's card of an Announcement's page (§9.4), at the foot of a Document's page (§9.5) and
  under a Basic Page's "เอกสารที่เกี่ยวข้อง" (§9.9), 12 px apart. On white a row is `bg-page`, and on the page's
  colour it is white with the `soft` shadow. It has radius 20, 16 px inside, 18 and 24 px from `sm`, a 1 px
  edge under forced colours, and holds, centred on each other and 16 px apart:
  - **the tile,** 52 by 60 px at least, on `surface-soft`, radius 14 and 18 at its upper right corner: the
    file's kind, such as "PDF", in `14` at 600, `brand-dark`, or "ไฟล์" when the file cannot be served or its
    name gives no kind. It has no icon (Product Owner, 2026-12-29: #704 comment 8187103682, item 4) and is
    decorative, since the words beside it say the kind;
  - **the facts line,** over the title in `14`, `text-secondary-on-soft`: the Document's type, "ปีงบประมาณ" and the
    year, the kind and the size, with "·" between two. One the Document lacks is left out with its mark, and
    each keeps to one line where there is room for it;
  - **the title,** in `row-title`, an H2 on `/documents` and an H3 elsewhere, `brand-dark`, whole at every length, to the Document's page. A
    superseded or expired Document has its `accent-warm` label 6 px under it;
  - **the button,** "ดาวน์โหลด" after a 20 px `download` icon in a `brand-dark` pill 48 px high (`PillLink`), for the
    file at EmDash's media URL under the uploaded file's name: at the row's right from `sm`, and below it
    across the row, 14 px under the rest. Its name goes on, out of sight, with the title, the kind and the
    size (WCAG 2.2 SC 2.4.4, 2.5.3). A file that cannot be served has "ไฟล์ไม่พร้อมให้บริการ" in its place.

  The title and the button are the row's two links, and the row itself answers no pointer: the title has a
  2 px underline under it and the button turns `brand-primary`. The title's link is 44 px high, and its ring
  lies inside that room, clear of the facts line. In a row with less room inside it than 12 times the visitor's text size, as a
  phone's is with text at 200 %, the tile stands over the words and the button's icon over its word.
- **The directory row** (`HealthServiceRow`; Feature 021 #706; spec #692 "Shared pieces"), a Health Service on
  `/health-services` (§7.9) and at the foot of a Health Service's page (§9.8). The rows share one white panel,
  radius 24, the `soft` shadow, a 1 px `border-default` line between two and a 1 px edge under forced colours.
  Each has 16 px over and under its parts and 16 to 24 px at its sides, with the window, and holds, centred on
  each other and 16 px apart:
  - **the tile,** 52 px, radius 16, `surface-soft`, with the 24 px `hospital` in `brand-dark`. It is decorative;
  - **the words,** whole at every length: the facts line in `14`, `text-secondary-on-soft`, its types, then its
    Areas, with "·" between the two and "," between two of one kind; the shown name in `picture-card-title`,
    `brand-dark`, an H2 on the list and an H3 at a foot; "ปิดให้บริการชั่วคราว" or "ไม่เปิดให้บริการแล้ว" in an
    `accent-warm` pill (`StatePill`) in `14`, 6 px under it; the official name when the shown one differs, in the
    facts line's look; and the address in `15`, `text-primary`, with the line breaks staff typed. What it lacks
    is left out;
  - **"เปิดแผนที่"** (`MapLink` `place`), when it has a map position, at the row's right from `sm` and 6 px under the
    words below it: words in `copy` at 600, `brand-dark`, underlined, 44 px high, after a 20 px `map-pin` and
    before a 16 px `arrow-up-right`, with no pill (Product Owner, 2026-12-30: #706 comment 8207951842, item 1).
    Under the pointer the underline is 2 px. It opens the map app in a new tab, and its name goes on, out of
    sight, with the shown name and "(เปิดในแท็บใหม่)" (WCAG 2.2 SC 2.4.4, 2.5.3).

  With a map position the name and "เปิดแผนที่" are the row's two links, and the row itself answers no pointer: the
  name has a 2 px underline under it, and its link is 44 px high or more with its ring inside that room, as a
  file row's. Without one, one link named by the name covers the row, which answers as a date-tile row: under the
  pointer and on the keyboard's focus it is `bg-page` with its name underlined, and the ring lies inside its
  edge. In a panel narrower than 14 times the visitor's text size, as a phone's is with text at 200 %, the tile
  stands over the words.
- **The Document row** on the About Document pages (Feature 010 #315; spec #311 "The Document repository",
  decisions 2, 8, 16 and 17; Feature 012 #366), and under a Service's "เอกสารที่เกี่ยวข้อง" with its title an H3
  (§9.7), `DocumentDownloadRow`: a white row, radius 22, the `card` shadow,
  14 px apart. It holds the file's tile (`FileTile`), the row's light tile
  (`RowTile`; Feature 014 #418, spec #417 "The light row tile", decision 12): 68 px with radius
  14 below `sm` and 92 px with radius 18 from `sm`, on flat `surface-soft`, with the 24 px
  `file-text` in `brand-primary` and under it the file's type ("PDF") at small size, semibold, in
  `brand-dark` (§3.2), or "ไฟล์" when the file cannot be served or carries no type in its name; it
  is decorative, and stays as it is under the pointer and under focus. Beside the
  tile: the facts line as before (`MetaLine`: type, Document date, "ปีงบประมาณ" and the year);
  a superseded or expired Document's `accent-warm` attention label on its own line; the title,
  an H2, `text-primary`, semibold, body size below `sm` and body-large from `sm`, two lines at
  most (Product Owner, 2026-11-16: #315 comment 6908747140, item 1), linking to the Document's
  page; and from `sm` the summary at label size in `text-secondary`, two lines at most. Then the
  download, the same for a superseded or expired Document, whose label above the title states its
  status (Product Owner, 2026-11-16: #315 comment 6909993217): a `brand-primary` pill 44 px high,
  with the 20 px `download` icon, "ดาวน์โหลด" semibold and the file's type and size in parentheses
  in regular weight, linking to the file at EmDash's media URL under the uploaded file's name. Its
  accessible name adds the Document's title after the visible words, for assistive technology
  only, so the downloads of a page are told apart (WCAG 2.2 SC 2.4.4, 2.5.3). A file that cannot
  be served shows "ไฟล์ไม่พร้อมให้บริการ" at small size, semibold, in `text-secondary`, in its
  place, and no link. The download sits at the row's right, beside the text, from `lg`; under
  the text at its start from `sm`; across the row under the tile and the text below `sm`
  (decision 17); its type and size stay whole on one line, and words that do not fit one line take
  two, centred 8 px inside the pill (`FileDownloadLink`, §9.6; #317). **No link covers the row**,
  unlike a whole card: the title and the download are
  its two links and its two focus stops, and a press elsewhere on it opens nothing (decision 16).
  Under the pointer the title turns `brand-primary` and underlined on its own link only (#315
  comment 6908747140, item 2), and the row takes the `deep` shadow, only with motion allowed;
  the download's fill turns `brand-dark`. Each row reveals as it comes into the window and shows
  whole while it holds the keyboard's focus (§8.12); under a Service's
  "เอกสารที่เกี่ยวข้อง" it shows at once (§9.7; Feature 011 #344). On the About Document pages the rows lie over
  the field's edge (§7.8); a search result is a row of its own since Feature 015 #434 (below); a Health
  Report's page shows its one Document in its card (§9.6; Feature 011 #343). With
  `--all-text` at the five widths every text of a row reads 4.97:1 or more, the facts line, the
  summary and "ไฟล์ไม่พร้อมให้บริการ" in `text-secondary` the lowest; the tile's "PDF" and "ไฟล์" 10.94:1 on the light tile (#418: `scripts/measure-text-contrast.ts --all-text --fold` at `2d2b027`),
  the download's words 6.45:1, the attention label 7.75:1 and the title 16.54:1. Both
  links' rings lie on the row's white: under each ring 6.45:1 at the five widths, beside the
  download's 6.07:1 or more (#315; measured at `fac3acd` with `scripts/measure-text-contrast.ts`,
  `scripts/measure-focus-contrast.ts` and `scripts/screenshot-fixtures/lists-by-count.ts`).
- **The Health Service row** under a Service's "หน่วยบริการสุขภาพที่ให้บริการนี้" (Feature 011 #341, #344; spec #338 "The Health
  Service Directory", decisions 12 and 16), `HealthServiceMapRow`, which `/health-services` had until the
  directory row (above) and which keeps this look until that page's ticket: the Document row's white row,
  radius 22, the `card` shadow and padding, 14 px apart, in one column at
  any count (decision 13). It holds the row's light tile (`RowTile`, as the Document row's: 68 px,
  radius 14, below `sm`; 92 px, radius 18, from `sm`; flat `surface-soft`) with the 24 px
  `hospital` alone in `brand-primary` (Feature 014 #418); it is decorative, and stays as it is
  under the pointer and under focus. Beside the tile: the facts line (`MetaLine`: the Facility Type and the Area,
  separated by "•", at small size in `text-secondary`), which wraps between facts and inside a fact
  only when that fact alone is wider than the line (Product Owner, 2026-11-18: #341 comment
  6966593423, item 2); a temporarily closed or inactive Health Service's `accent-warm` attention
  label on its own line, and none for an active one; the shown name, an H3, `text-primary`,
  semibold, body size below `sm` and body-large from `sm`, two lines at most, linking to the Health
  Service's page; the official name when the display name differs, at small size in
  `text-secondary`; and the address with the line breaks staff typed, at label size in
  `text-secondary`, two lines at most at every width. Then "เปิดแผนที่" when the Health Service has
  valid coordinates: the outlined pill (`border-input` edge, `brand-primary` label, 44 px high),
  semibold as the prototype's (#341 comment 6966593423, item 1), with the 20 px `map-pin` before the
  words and the 16 px `arrow-up-right` after, linking to the map address its coordinates build
  (`src/lib/map-link.ts`) in a new tab. Its accessible name adds the shown name after the visible
  words, then "(เปิดในแท็บใหม่)", for assistive technology only. One without both
  coordinates shows no map link, and its place stays empty. The map sits as the Document row's
  download: at the row's right, beside the text, from `lg`; under the text at its start from `sm`;
  across the row under the tile and the text below `sm`, its words centred. **No link covers the
  row:** the name and the map are its two links and its two focus stops, and a press elsewhere on
  it opens nothing. Under the pointer the name turns `brand-primary` and underlined on its own
  link only, and the row takes the `deep` shadow, only with motion allowed. The rows show at once (§9.7).
  "เปิดแผนที่" on `/contact` keeps its pill without the `map-pin`.
  With `--all-text` at the five widths every text of a row reads 4.97:1 or more, the facts line,
  the official name and the address in `text-secondary` the lowest; "เปิดแผนที่" 6.45:1, the
  attention label 7.75:1 and the name 16.54:1. Both links' rings lie on the row's white: under each
  ring 6.45:1 at the five widths, beside the map's 6.07:1 or more (#341; measured at `bf2b3d4` with
  `scripts/measure-text-contrast.ts` on the demo dataset's directory and with
  `scripts/screenshot-fixtures/health-services.ts`, and `scripts/measure-focus-contrast.ts`).
- **The Health Report row** on `/health/reports` (Feature 011 #342; spec #338 "The Health Reports
  list", decisions 1 and 12), `HealthReportRow`, on the row it shares with a
  search result's (`LinkRow`): white, radius 22, the `card` shadow, 12 px of padding, and from `sm` 18 px
  above and below, 22 px at the right and 18 px at the left; the rows 14 px apart, over the field's edge, in one column at any count. It holds the row's light tile (`RowTile`, as the
  Document row's: 68 px, radius 14, below `sm`; 92 px, radius 18, from `sm`; flat `surface-soft`;
  Feature 014 #418, where the row's own copy of the tile went) with the 24 px `file-chart-column`
  in `brand-primary` and under it the fiscal year at small size, semibold, in `brand-dark`, as the
  file tile's "PDF" (§3.2), or the icon alone for a report without a fiscal year; it is
  decorative, and stays as it is under the pointer and under focus. Beside the tile, 4 px apart: the facts line (`MetaLine`: the Report
  Type, the date the list orders by, the report date or else the publication, and "ปีงบประมาณ" with
  the year, separated by "•", at small size in `text-secondary`), which wraps between facts and
  inside a fact only when that fact alone is wider than the line; the title, an H2,
  `text-primary`, semibold, body size below `sm` and body-large from `sm`, two lines at most, cut
  with an ellipsis; from `sm` the summary at label size in `text-secondary`, two lines at most;
  and the reporting period, "ช่วงเวลาของรายงาน:" and the period, at small size in `text-secondary`.
  Each part shows only when set. From `sm` a 40 px `surface-soft` circle with a 20 px `arrow-right`
  in `brand-primary` ends the row. **One link**, named by the title, covers the row, with the lists' `focus-ring-banded`, the
  first row lying over the field's edge; the facts and the period stay outside its name. A report
  row has no download: the list does not read its Document (decision 1). Under the pointer the
  title turns `brand-primary` and the arrow's circle `accent-warm` with a `brand-dark` arrow; with
  motion allowed the row also moves 10 px to the right with the `deep` shadow, and the link
  reaches back over the strip it left. Each row reveals as it comes
  into the window and shows whole while it holds the keyboard's focus (§8.12). With `--all-text`
  at the five widths every text of a row reads 4.97:1 or more, the facts line, the summary and the
  period in `text-secondary` the lowest; the tile's fiscal year 10.94:1 on the light tile (#418: `scripts/measure-text-contrast.ts --all-text --fold` at `2d2b027`) and the title
  16.54:1. The first row's ring, over the field's edge, reads 1.00:1 under it on about half its
  length, and with the band 5.43:1 or more beside it, none under 3:1; a later row's 5.39:1 under
  it and 6.07:1 beside it (#342; measured at `7b49b6e` with `scripts/measure-text-contrast.ts` on
  the demo dataset's list and with `scripts/screenshot-fixtures/lists-by-count.ts`, and
  `scripts/measure-focus-contrast.ts`).
- **A search result's row** on `/search` (Feature 015 #434; spec #432 "A result's row", decisions
  3 and 10, prototype P2), `SearchResultRow`: the Health Report row with a result's content, on
  the row the Health Report's and a result's rows share (`LinkRow`; Product
  Owner, 2026-11-24: #434 comment 7124814084, item 2): white, radius 22, the `card` shadow, 12 px
  of padding, and from `sm` 18 px above and below, 22 px at the right and 18 px at the left; the
  rows 14 px apart, 32 px under the groups' card (§7.8); its parts in one line at every width,
  centred on each other, 14 px apart and 22 px from `sm`. It holds the row's light tile (`RowTile`:
  68 px, radius 14, below `sm`; 92 px, radius 18, from `sm`; flat `surface-soft`) with the 24 px
  icon of the result's kind in `brand-primary` and nothing else, its kind's list heading icon or
  `info` for a Basic Page (§5); it is decorative, since the facts line says the kind in words.
  Beside the tile, 4 px apart: the facts line (`MetaLine`: the kind in Thai, or a MOIT's
  "MOIT n" and "ปีงบประมาณ" with the year, then the date its kind's list shows, none for a kind
  listed undated, at small size in `text-secondary`); the title, an H2, `text-primary`, semibold,
  body size below `sm` and body-large from `sm`, shown whole on as many lines as it needs; the
  snippet, when the result has one, at the label token's size and line height in regular weight
  below `sm` and at body size from `sm`, in `text-secondary`, its marks semibold `text-primary`
  without a fill; and the status label its kind's list states, when it has one, a closed Announcement's `brand-dark` on
  `accent-warm` (`StatusLabel`), 6 px under the line above it. From `sm` the round `arrow-right` ends the row, none below. **One link**, named by
  the title, covers the row, with the lists' `focus-ring-banded`; the facts, the snippet and the
  status stay outside its name. Under the pointer the title turns `brand-primary` and the arrow's
  circle `accent-warm` with a `brand-dark` arrow; with motion allowed the row also moves 10 px to
  the right with the `deep` shadow, and the link reaches back over the strip it left, as the Health
  Report row's (#434 comment 7124814084, item 1). Each row reveals as it comes into the window and
  shows whole while it holds the keyboard's focus (§8.12). No internal field shows.
- **Crops:** a card of a News or an Activity shows a
  portrait picture whole and lets a landscape or square one fill its frame (`CardPicture`, below), but where
  the News' own cards show every picture whole; an Activity's photographs are cropped to
  4:3 (§9.2), and a person's portrait is a circle inside its ring (`PersonPicture.astro`) on a
  leader's card and in a unit's panel, and without a ring in the Homepage's Leadership strip (§8.5). Every picture a
  page crops keeps in view the focal point that its field's value carries: its `object-position`
  is that point. Without a focal point a card, a tile and a photo show the picture's middle, and
  a portrait its top, where the face is (#284 comment 6870867641, item 2; #298 comment
  6892189972, decisions 1 and 2). EmDash's placeholder would drop the focal point, so every
  cropped picture takes none, which `tests/node/public-media.test.ts` checks.
- **The small card** (`SmallCard`; Feature 021 #696; spec #692 "Shared pieces") is a News or an
  Activity as a picture, a date and a title, with no surface of its own, so it stands on white and on
  `bg-page`. The Homepage's Activities show it (§8.10), and the foot of a News item's page (§9.3; #699) and of
  an Activity's (§9.2; #701).
  - **The words stand under the picture** from `sm`, 10 px below it: a 4:3 picture, radius 18. Below
    `sm` it is a row, the words 16 px beside a 96 px square picture, radius 14, and centred on it. A
    News row (§8.6) is that row at every width, its title in `row-title`. The picture's side and that
    space are in px, so a larger text size takes no room from the words, which have 176 px at 320 px.
  - **The picture** (`CardPicture`) fills its frame, from its middle or around its focal point, when it
    is landscape or square. A portrait one, higher than it is wide (`src/lib/picture-shape.ts`),
    shows whole in the frame's middle on `surface-soft`; one whose size is not known fills the frame. In a `SmallCard` with `whole`, as on a News item's page, a picture of
    every shape shows whole, across the frame's width or height, since a News picture often has words
    to read (#699).
    The shape is the recorded size's. An upload in the Admin records the size a browser shows; a file
    sent through the API without one, as the WordPress migration's are, records the header's, so a
    photo taken with the phone upright counts as landscape there and fills the frame
    (`docs/agents/emdash-1.1.0.md` "Media").
    Without a picture, or when its media item was deleted, the frame stays: `surface-soft` with a
    48 px `surface-base` tile, radius 14, that holds a 24 px `brand-primary` icon, `newspaper` for a
    News and `camera` for an Activity (Product Owner, 2026-12-27: #696 comment 8120680399, items 1 and
    2). The picture is decorative.
  - **The date** is `14` in `text-secondary`, at every width, and the title an H3 in
    `small-card-title`, Mitr and `brand-dark`, 2 px under it. The title is never cut to a number of
    lines. A word it keeps whole (§4.1) may break where its column is under 8 rem, which only a
    visitor's larger text size makes it.
  - **One link** named by the title covers the whole card; the date stays outside its name. Under the
    pointer and on the keyboard's focus the title takes a 2 px underline, and the picture grows by 4 %
    inside its frame where motion is allowed; the card does not rise (Product Owner, 2026-12-28: #697
    comment 8132826995, item 2). The focus ring is the global outline, and under forced colours the card
    has a 1 px edge.
- **The picture card** (`PictureCard`; Feature 021 #698; spec #692 "Shared pieces") is an item of a
  list as a picture, a line of facts and its whole title, with no surface of its own, on white. The
  News lists show it (§7.9); the other lists of pictures take it with their tickets.
  - **From `sm`** the words stand 12 px under a 4:3 frame, `surface-soft` with a 1 px
    `border-default` edge and radius 20, that shows the picture whole in its middle, portrait, square
    or landscape, 12 px inside. **Below `sm`** it is a row 14 px above and below a `border-default`
    line: the words 16 px beside a 96 px square, radius 14, on `surface-soft`, that shows the picture
    whole too (Product Owner, 2026-12-28: #698 comment 8138046527, item 3). The square and that space
    are in px.
  - **The facts** are the date, `14` in `text-secondary`, and on Health News a dot and the News' first
    Health Topic, or the one that narrows the view (Product Owner, 2026-12-28: #698 comment 8141557688,
    item 1). **The title** is `picture-card-title`, 18 px, and `row-title` below `sm`, in
    `brand-dark`: an H3 under the list's own heading, else an H2. It is never cut to a number of
    lines. A word it keeps whole (§4.1) may break where its column is under 8 rem. The card shows no
    category and no summary.
  - **The missing picture, the link, the pointer and the focus** are the small card's (above): the
    `newspaper` tile, one link named by the title, the underline and the 4 % the picture grows, no
    rise, and a 1 px edge under forced colours.
  - The cards go one, two and three to a row at `sm` and `lg`: 12 px apart across and 18 px down from
    `sm`, 16 and 24 px from `md`, 24 and 36 px from `wide`. A last row may hold fewer.
- **The photo card** (`PhotoCard`; Feature 021 #701; spec #692 "Activities") is an Activity on its list
  (§7.9): a photograph, a line of facts, the whole title and the start of its story, with no surface of its
  own, on white. It is a card at every width, as wide as its column, on a phone too, where a picture
  card is a row.
  - **The photograph** stands in a 3:2 frame, radius 20, and follows the small card's rule: a landscape or
    square one fills the frame, a portrait one shows whole on `surface-soft`.
  - **The facts,** 12 px under it, are when the Activity was held, else its publication, and after a dot its
    place, `14` in `text-secondary`, on a line that wraps; the dot keeps to the date's side, and the date
    alone never breaks. **The title** is `picture-card-title`, and `row-title` below `sm`, in
    `brand-dark`: an H3 under the list's own heading, else an H2, never cut to a number of lines.
    **The story,** its summary, is under the title from `sm`: its first two lines, `15` in
    `text-secondary`, 6 px under it. It is whole on the Activity's page.
  - **The missing picture, the link, the pointer and the focus** are the small card's (above): the
    `camera` tile, one link named by the title, the underline and the 4 % the picture grows, no rise, and
    a 1 px edge under forced colours.
  - The cards go one, two and three to a row at `sm` and `lg`: 28 px apart down, and 36 px from `sm`; 12 px
    across from `sm`, 16 px from `md` and 24 px from `wide`. A last row may hold fewer.
- **The text card** (`TextCard`; Feature 021 #697; spec #692 "Text card") is a card of words alone: it
  shows no picture, icon or drawing, also when its entry has a picture. The Homepage shows it (§8.8), the
  Health Content list (§7.9; #700) and the foot of a Health Content page (§9.14). Radius 20, a 1 px
  `border-default` edge, 16 to 28 px of padding with the window, and the ground its section does not
  stand on. The cards of a row share one height.
  - **The words:** a Health Topic and the date on one line, `14` in `text-secondary`, with a
    dot between them that keeps to the date's side when a long topic wraps; without a topic the date
    stands alone. The topic is the item's first, or the one that narrows the view (Product Owner,
    2026-12-28: #700 comment 8154288090, item 2). 2 px under it the title, in `card-title-fluid`, Mitr and
    `brand-dark`: an H3 under a section's heading, else an H2; 8 px
    under that the whole summary, `copy` in `text-primary`, when there is one. Nothing is cut to a
    number of lines, and a word the title keeps whole (§4.1) may break where the card is under 8 rem.
  - **Below `md`** the Homepage's card shows the topic and the title alone (§8.8); the others show every
    part at every width.
  - They go two to a row from `md`, 16 px apart and 24 px from `wide`, and one to a row below, 12 px
    apart. A last row of one leaves the place at its right empty.
  - **One link** named by the title covers the whole card; the topic, the date and the summary stay
    outside its name.
  - **Under the pointer and on the keyboard's focus** the card rises 4 px with the `lift` shadow in
    250 ms, its focus ring with it, its edge turns `brand-primary` and its title takes a 2 px
    underline. With reduced motion preferred it keeps its place and the rest answers at once. The link
    reaches down over the strip the card left, as a card with a drawing does (§8.4). Under forced
    colours the card keeps its edge.
- The ITA landing has a card of its own for each fiscal year, `ItaYearCard` (§8.3).
- **A leader's card** (`LeaderCard`; Feature 012 #367; spec #365 "Leadership", decision 11) shows a
  leader on `/about/leadership`, over the field's lower edge (§7.8), and links nowhere: Personnel
  has no page of its own (`03` §5).
  - **The featured card** holds the first leader by Leadership order, across the row: white, the
    `deep` shadow, radius 24, 24 px of padding, 32 px from `sm` and 32 by 40 px from `lg`; the
    picture in its ringed circle (`PersonPicture`) at 96 px, 128 px from `sm`, with a 6 px
    gap and the 3 px `accent-warm` ring; the shown name as an H2 at H3 size, H2 size from `sm`, in
    `text-primary`; the position at body-large in `brand-primary`; the unit at small size in
    `text-secondary`; the public contact under "ช่องทางติดต่อ" (`PublicContact`). Below `sm` the
    picture lies above the text, 20 px over it; from `sm` beside it, 32 px away, the two centred
    on each other. From `sm` a decorative `surface-soft` circle of 240 px lies at the lower right,
    cut by the card's edge.
  - **The others' cards** follow 32 px under it, three to a row from `lg`, two from `sm` and one
    below, 20 px apart from `sm` and 16 px below, the cards of a row one height: white, the `card`
    shadow, radius 24, 20 px of padding; the ringed circle at 60 px, 76 px from `sm`, with a 4 px
    gap and the 2 px `border-default` ring; beside it, 16 px
    away and 20 px from `sm`, from its top, the name as an H2 at body-large, semibold, in
    `text-primary`, the position in `text-secondary`, the unit at small size in `brand-primary` and
    the public contact under "ช่องทางติดต่อ".
  - Each part shows only when it is set. A picture is decorative and covers its circle from its top
    or around its focal point, with no placeholder; without one, or with one whose media item was
    deleted, the circle is plain `surface-soft`. With one leader the featured card shows alone.
    The leaders stay one ordered list. Each card, the featured one too, reveals as it comes into
    the window (§8.12); no card holds a link or a control, so none takes the keyboard's focus.
- **A unit's panel** (`UnitPanel`; Feature 012 #370; spec #365 "Personnel", decision 12) shows an
  organizational unit and its people on `/about/personnel`, over the field's lower edge (§7.8),
  one panel per unit, 24 px apart: the units holding Leadership first, by the lowest Leadership
  order among their people with ties in Thai order, then the other units in Thai order, and the
  Personnel without a unit last under "ไม่ระบุหน่วยงาน", a leader among them too (#511). Inside a
  panel the leaders come first in Leadership order, then everyone else by name.
  - **The panel:** white, the `card` shadow, radius 24, 20 px of padding and 28 px from `sm`. Its
    head is the 40 px soft tile (`SoftTile`, `surface-soft`, radius 14), which a MOIT's
    Requirement card shares (§9.11), with the 20 px `users-round` in `brand-primary`, decorative, and 12 px beside it the unit's name as an H2 at H3 size in
    `text-primary`, the two centred on each other; a 1 px `border-default` rule lies 16 px under
    them.
  - **Its people,** 20 px under the rule, its leaders first in Leadership order and then by name,
    one to a row below `sm`, two from `sm` and three from `lg`, 24 px across and 20 px down, each
    a compact row that links nowhere: the picture in
    its ringed circle (`PersonPicture`) at 52 px, 60 px from `sm`, with a 2 px gap and the
    2 px `border-default` ring; beside it, 14 px away, from its top, the shown name as an H3 at
    body size, semibold, in `text-primary`, the position at label size, regular, in
    `text-secondary`, 2 px apart, and the public contact under "ช่องทางติดต่อ" (`PublicContact`,
    10 px under them: its own 8 px and the row's 2 px). The panel names the unit, so a row leaves it out.
  - Each part shows only when it is set; the picture as a leader's card has it (above). Each panel
    reveals as it comes into the window (§8.12); no row holds a link or a control. With no one the
    list's empty state lies over the edge.

### 7.4 Header and navigation

`src/layouts/SiteLayout.astro` (Feature 021 #693; Product Owner, 2026-12-26: #692 comments
8097192458 and 8097715583, #693 comment 8098093299). It replaces Feature 008's shell (#240), whose
native menu it keeps:

- **One white bar at every width,** 68 px high, with a hairline under it: the logo or placeholder
  mark, 40 to 44 px with the window, the site title in Mitr (`header-title`), the optional tagline
  from 768 px, a round 44 px search link to `/search`, named "ค้นหา" for assistive technology, and
  the menu's button. No entry of the menu stands in the bar, and no link to `/contact`.
- **It stays at the window's top** while the page scrolls, and not on a window under 480 px high.
- **The menu's button** is a `brand-dark` pill, 44 px high, with a 20 px Lucide `menu` icon while
  closed and `x` while open, both decorative. It is named "เมนู" at every width and shows the word
  from 360 px; below that the icon stands alone, so the title keeps its two lines at 320 px.
- **The panel** opens under the bar, over the page: white, radius 28, the `lift` shadow, in the
  page's column. It holds the main navigation's six entries (`src/lib/navigation.ts`), each an H2
  that links to its section with the section's pages under it, in one column, three from 768 px and
  six from 1,100 px. The entry of the page's section is semibold over a 3 px `accent-warm` line and
  says so with `aria-current`; the Homepage marks none. Under a rule, "ติดต่อเรา" as a `brand-dark`
  pill and, on every page but the Homepage, Office Contact's telephone number and opening hours,
  each when set (`OfficeCall`); assistive technology hears "โทรศัพท์" before the number (#697 comment
  8109877522). A panel taller than the window scrolls inside it, with a soft
  `brand-dark` shade at its lower edge while there is more below and at its upper edge while there
  is more above (`scroll-cue`; Product Owner, 2026-12-27: #693 comment 8107872916); one that fits
  has none.
- **It is a native `<details>`,** with no client JavaScript. The button closes it, and so does a
  press outside it. When focus moves on to a part of the page or the footer the panel hides, so it
  never covers what has focus (WCAG 2.2 SC 2.4.11). After the skip link, which gives focus to the
  page as a whole, it stays until the next stop, so a screen reader's press of the button there
  still shows the menu. Escape does not close it.
- **Nothing is left under the header.** `scroll-padding-top` keeps what focus or an anchor link
  scrolls to below `--header-offset`. A sticky box elsewhere (the MOIT page's table
  of contents) sits `--header-offset` plus 24 px from the top.
- **The skip link** is the header's first link and shows under the header's lower edge when it
  takes focus, as an `accent-warm` pill.
- **A larger browser text size** keeps the header one bar: its buttons, its emblem and the gutters are
  in px, the words in rem, and the title wraps rather than push a button off the bar. A longer
  configured title takes more lines, and the bar grows with it (§10).
- **Focus rings:** `brand-primary` in the header, `accent-warm` in the footer.

**Footer.** A `brand-dark` card with radius 32 in the page's column, on the page's own colour: the
logo or placeholder mark (`accent-warm` here; a configured logo sits on a white tile), the site
title and "จังหวัดแพร่ · กระทรวงสาธารณสุข" under it, and at the right, or under them where they do not
fit, the links to the published policy pages, "นโยบายความเป็นส่วนตัว" and "การเข้าถึงเว็บไซต์"
(`src/lib/basic-pages.ts`), and nothing else (Product Owner, 2026-12-27: #693 comment 8099520843).
It holds no menu, no contact detail and no official channel: the menu's panel leads to `/contact`,
which has them (§9.10).

`tests/browser/public-shell.spec.ts` holds the shell's cases, and restores the settings it changes in
`finally`.

### 7.5 Breadcrumb

`src/components/Breadcrumb.astro` (#192; spec #190 “Breadcrumb below 640 px”; Product Owner,
#190 comment 6707205912, Breadcrumb B) follows Sitemap `03` §14's public hierarchy:

- Ancestors remain full-text links, root first; the trail can wrap across rows.
- The current page is text with `aria-current="page"`. Below 640 px its label occupies one line,
  with ellipsis only when it exceeds its available width. The underlying text remains complete
  for assistive technology; a short label that fits shows in full.
- The H1 keeps its full text, type and wrapping. From 640 px the current breadcrumb label wraps
  as before. Breadcrumb labels remain outside ThaiTitle's word-keeping scope (§4.1).
- The public-browser suite covers long and short labels at 320/375/639/640/1440 px, ancestor
  destinations, H1, clipping, keyboard navigation, axe, reflow and JavaScript-disabled pages.
- **In an inner page's light hero** (§7.9; Feature 021 #698) the trail takes one line
  (Product Owner, 2026-12-28: #698 comment 8138046527, item 2): the ancestors and the separators keep
  their size and the current page alone gives way, cut with an ellipsis, its text whole in the page
  for assistive technology. It is centred with a centred hero, and from `lg` no wider there than 66 % of the window, clear of the drawings at its sides (#706). Beside a card, from `lg`, it ends 108 px
  before the column's right edge, clear of the drawing at the card's upper corner (#700). Under three ancestors, as on a Health
  Content page (§9.14) and a Health Service's (§9.8), one line would leave a phone no room for the page's name: below `sm` (640 px at the usual text size, 1,280 px at 200 %) the name
  takes a line of its own, cut with an ellipsis, and the ancestors stay whole and wrap where a larger
  text size needs it (Product Owner, 2026-12-28: #700 comment 8154288090, item 1). Every other trail in
  that hero does the same in a window under 15 times the visitor's text size (`15rem`: 480 px at 200 %,
  240 px at the usual size), where the name would have no room left (Product Owner, 2026-12-28: #700
  comment 8156577440), and there an ancestor wider than the window takes a second line (#706). Each other page keeps
  the rules above until its ticket.
- On the deep field under a page's heading (§7.8) or a post's header (§9.1) the links and the current page are
  `surface-base` and the separators `surface-base` at 75 %, with the field's `accent-warm` focus
  ring. The page shows the breadcrumb on its field in place of the shell's, with the same items,
  markup and one-line rule; a link there keeps its underline and does not change under the pointer.

### 7.6 Pagination

`src/components/Pagination.astro` (#196; spec #190 “Pagination”; Product Owner, #190 comment
6707205912, Pagination B) serves search and every paged list but `/news` and Health News, which have `Pager`
(§7.9) since Feature 021 #698, Health Content, since #700, `/activities`, since #701, `/announcements`, since #702, `/documents`, since #705, and `/health-services`, since #706; the other lists take it with their tickets:

- Below 640 px, “หน้า N” is centered on a row of its own. Below it, Previous starts at the left
  and Next ends at the right, in two columns sized to their contents, so both labels keep one line
  at 320 px with `text-label` type, 20 px side padding and the 44 px height. The pager is 82 px
  tall (a 22 px line, the 16 px gap and the links), where one row is 44 px; that height is the
  accepted tradeoff for the same placement at every phone width.
- From 640 px the number and links share one row, with Previous at the left, Next at the right and
  even space around the number.
- Previous appears only after page 1, and Next only when another page exists; page 1 with no other
  page has no pager. The pager has no disabled link and no total page count, since a list knows
  only whether a further page exists.
- The links are native and work without JavaScript. Each keeps the page's other query parameters
  and changes only `page`, and page 1's address carries no page number (`src/lib/pagination.ts`).
- The public-browser suite goes through a filtered list's real first, middle and last pages, the
  Documents' in `Pager`'s look, at 320, 375, 639, 640, 768, 1,023, 1,024 and 1,440 px. It covers single-page results at 320 and
  1,440 px, search at 320 and 640 px, keyboard use, axe, reflow, and JavaScript-disabled pages at
  320 and 640 px.

### 7.7 Filter form

`src/components/FilterForm.astro` (#197; spec #190 “FilterForm clear action”; Product Owner, #190
comment 6707205912, FilterForm B) serves Services. Documents has
`HeroFilterForm` since Feature 021 #705, and the Health Service Directory since #706, which keeps every rule here but the look and the places (below):

- “แสดงผล” is the solid `brand-primary` submit button. “ล้างตัวกรอง” beside it is an outlined pill: a
  1 px `border-input` edge, a `surface-soft` fill and a `brand-primary` label, turning `surface-base`
  on hover. That is the reverse of `ActionLink`'s secondary, which is white at rest and soft on
  hover. Both actions are at least 44 px tall and the same height at every width.
- The clear link is a native anchor to the list's own address, not a reset button: it drops every
  filter and any page number. It shows only for a filter the server applied. A draft change in a
  field does not show it, nor does a blank value or one the list sets aside, such as a Document
  fiscal year that is no number. An applied value that matches nothing still shows it.
- The form is a plain GET form that works without JavaScript. Its field names, options and values
  stay in the address, which reproduces the results. It carries no page number, so submitting starts
  the list from its first page.
- Below 640 px the fields stack above the actions, each as wide as the form. From 640 px a field is
  288 px wide, and fields and actions wrap inside the form.
- **In a light hero's card** (`HeroFilterForm`; Feature 021 #705, #706; spec #692 "The hero (every page)",
  "Documents", "Health Services") the form is the card: white, radius 28 with the `lift` shadow, 20 to 32 px inside and 32 to
  48 px under its last line, clear of the drawing at that corner. At every width its parts stand one under
  another, 14 px apart: each label 6 px over its field, in `copy` at 500; the fields across the card, 48 px
  high with a 1 px `border-input` edge and radius 14; "แสดงผล" across it as a `brand-dark` pill 48 px high,
  `brand-primary` under the pointer; and "ล้างตัวกรอง" centred under it, a link 44 px high in `brand-dark` at
  600, whose 2 px underline is `brand-dark` at 30 % and whole under the pointer. A field with no value to
  offer is left out (`src/lib/document-choice.ts`). A term, or a year from 1 to 9999, in the address that no published entry has matches
  nothing, and its field then shows its first choice, such as "ทุกปีงบประมาณ" (Product Owner, 2026-12-30: #705
  comment 8205470466, item 1). A text field, the directory's name, has the same look and keeps what was typed, and
  the button of a form with one says "ค้นหา" after a 20 px `search` icon in the place of "แสดงผล" (#706).
- The public-browser suite goes through all three lists, with Documents' three selects and the
  directory's Area and name fields. The applied and draft states, the first-page restart and the
  keyboard run at 320 px, and JavaScript-disabled pages at 320 and 1,440 px. Target height, look and
  fit run at 320, 375, 639, 640, 768, 1,023, 1,024 and 1,440 px, hover at 1,440 px, and axe, focus
  and reflow at 320, 375 and 1,440 px.

### 7.8 List heading on the deep field

`ListHeading` (Feature 009 #281, #282; spec #280 "The field under a heading", "List heading")
heads, since
Feature 011 #339 (spec #338 "Decisions", 5, 6 and 15) the Health Information hub (`/health`), the
Health Reports list (`/health/reports`) and the Service catalog (`/services`), and since Feature 012 #366 (spec #365 decisions 4 and 5) the
About Document pages (`/about/policies`, `/about/plans` and `/about/results`), and since #367
(spec #365 decisions 4 and 11) the Leadership page (`/about/leadership`), and since #370 (spec
#365 decisions 4 and 12) the Personnel page (`/about/personnel`), and since #369 (spec #365
decisions 4, 9 and 13) the Contact page (`/contact`), and since Feature 013 #393 (spec #392
decisions 2, 7 and 11) the ITA landing (`/ita`), and since #394 (spec #392 decisions 2 and 12) a
fiscal year's page (`/ita/{fiscal-year}`), and since Feature 015 #433 (spec #432 decisions 2, 4, 8
and 9) Search (`/search`), and since #435 (spec #432 decisions 5, 6 and 11) the site's 404 page,
without a breadcrumb.

- **The field** is the deep green field (`DeepField` with `kind="list"`, the
  `deep-field` utility): lower corners of radius 32 (24 below `sm`), `surface-base` text and
  the `accent-warm` focus ring. What lies on it is little, from a measure on the prototype (spec
  #280 "Measured in the prototype": with more glows and rings a list's lead read 3.42:1
  and an outlined link's words 2.47:1):
  - from `sm` its glow is small, 28 % of the field's width by 12 rem at the upper right corner;
    below `sm` it is the utility's phone glow;
  - it has the large ring alone, from `lg`;
  - it has no `accent-warm` glow and no small ring, and no `surface-soft` glow either, as the
    prototype's field (Product Owner, 2026-11-13: #281 comment 6847783611, item 2).
- **On it, in this order:** the breadcrumb (§7.5), 24 px under the header; the heading block of
  Feature 008's look (`SectionHeading`) with the page's H1 in `section-title` (§4), an
  `accent-warm` icon tile, 72 px and 52 px below `sm`, with a
  `brand-dark` 24 px icon and the label between slashes; and the lead at body-large, 16 px under the
  heading. The breadcrumb and the heading are 24 px apart below `sm` and 32 px from `sm`. Every
  text is solid `surface-base`: `scripts/measure-text-contrast.ts` cannot read text at 90 % white,
  which Tailwind writes as `color-mix`.
- **`/health`** and **`/health/reports`** are labelled "สุขภาพ" over their H1s
  "ข้อมูลสุขภาพ" and "รายงานสุขภาพ", with `heart-pulse` and `file-chart-column`; **`/services`**
  "บริการ" over "บริการประชาชน", with `users` (spec #338 "Decisions", 14).
  None has a pill link, and each keeps its lead, its title in the head and its breadcrumb (spec
  #338 "Decisions", 5).
- **The About Document pages** are labelled "เกี่ยวกับเรา", the About section's title, over their
  H1s "นโยบาย", "แผนงาน" and "ผลการดำเนินงาน", with `scroll-text`, `clipboard-list` and
  `chart-column`, their breadcrumbs through เกี่ยวกับเรา. None has a pill link or links under the
  lead, and each keeps its lead, its title in the head and its breadcrumb (spec #365 decision 4).
- **`/about/leadership`** is labelled "บุคลากร", over
  its H1 "ผู้บริหาร", with `user-round`, its breadcrumb through เกี่ยวกับเรา. It has no link, and
  keeps its lead, its title in the head and its breadcrumb (spec #365 decision 4; Feature 012
  #367).
- **`/about/personnel`** is labelled "เกี่ยวกับเรา" over its H1 "บุคลากร", with `users-round`, its
  breadcrumb through เกี่ยวกับเรา. It has no link, and keeps its lead, its title in the head and its
  breadcrumb (spec #365 decision 4; Feature 012 #370).
- **`/contact`** is labelled "ติดต่อ" over its H1
  "ติดต่อเรา", with `headset`, its breadcrumb under หน้าแรก, as it belongs to no section. It has no
  link, and keeps its lead, its title in the head and its breadcrumb (spec #365 decision 4; Feature
  012 #369). Its details card lies over the field's edge; with no Office Contact detail set nothing
  does, and the field ends 40 px under the lead below `sm` and 48 px from `sm`, as a header's field
  without a card (§9.1; `ListHeading`'s `overEdge={false}`; spec #365 decision 9; §9.10).
- **`/ita`** is labelled "ITA", the main navigation's word, over its H1
  "การประเมินคุณธรรมและความโปร่งใส (ITA)", with `shield-check`, its breadcrumb ending at ITA. It has no pill link or links
  under the lead, and keeps its lead, its title in the head and its breadcrumb (spec #392 decision
  2; Feature 013 #393). Its year cards lie over the field's edge, or with no published MOIT its
  empty state (§8.3).
- **A fiscal year's page** (`/ita/{fiscal-year}`) is labelled "ITA" over its H1 "ITA ปีงบประมาณ
  พ.ศ. YYYY", with `calendar-check`, its breadcrumb หน้าแรก › ITA › ปีงบประมาณ YYYY. It has no pill
  link or links under the lead, and keeps its lead, its title in the head and its breadcrumb (spec
  #392 decision 2; Feature 013 #394). Its MOIT rows lie over the field's edge; a year's page
  always holds a MOIT, so it has no empty state (§8.3).
- **`/search`** is labelled "ค้นหา" over its H1 "ค้นหาข้อมูล", with `search`, its breadcrumb
  หน้าแรก › ค้นหา; its title in the head and its breadcrumb read "ค้นหา" (spec #432 decision
  2; Feature 015 #433). It has no pill link or links under the lead, and shows its lead in the
  start state alone, an address without `q`, so a phone's first result starts higher (decision 4:
  at 375 px no lower than 706 px). Under the heading block, or the lead, 24 px below
  `sm` and 32 px from `sm`, lies the search pill (`SearchPill`, below), holding the address's query, with
  the placeholder "ค้นหาบริการ ข่าวสาร หน่วยบริการ หรือเอกสาร…" and no submit state (decision 9;
  spec #432 "The search pill"). Before a search nothing lies over the field's edge: the field ends
  40 px under the pill below `sm` and 48 px from `sm`, and the page's own 64 px, 80 px from `lg`,
  follow before the footer. After one the block over the edge is the state's empty state, the
  white `EmptyState` card with the state's words and links (a query too short or empty, nothing found, a failed
  search), or with results the groups' card: white, the `card` shadow, radius 24 and 20 px inside,
  holding the eight group links (44 px pills at label size, 8 px apart and wrapping
  inside it, the current one `brand-primary` with `surface-base` words, the others `surface-soft`
  with `brand-dark` words and `border-default` under the pointer, a group at 0 still a link with
  its count) and 16 px under them "พบ n รายการ" at label size in `text-secondary`. The results, a
  search result's row each (§7.3; Feature 015 #434), 14 px apart, follow it, then the pager, 32 px
  apart; a group at 0 or a page past
  the last shows its empty state under the card in their place (spec #432 "`/search`: each state
  over the field's edge"). With motion allowed the heading block, then the lead, then the pill
  rise in; each result's row reveals as it comes into the
  window (#434); the breadcrumb, the groups' card, an empty state and the pager show at once.
- **The search pill** (`SearchPill`; `/search` and the 404 page) is white, 68 px high (60 px below
  `sm`), at most 540 px wide and 640 px from `lg`, with a round `accent-warm` submit button of
  52 px (44 px below `sm`). Its field and its form are labelled "ค้นหาในเว็บไซต์", and it submits
  to `/search`. While its field has focus, from a click as from Tab, the field shows no ring of its
  own and the whole pill takes the `accent-warm` ring of the parts on the field, 3 px wide and 2 px
  outside it; its button keeps the page's `brand-primary` ring on the pill's white
  (`focus-ring-on-light`). A browser without `:has()` draws no ring around the pill, and there the
  field keeps its own `brand-primary` ring inside the pill (Product Owner, 2026-11-24: #436 comment
  7135305142, option A). The button's growth on hover moves only without a reduced-motion
  preference.
- **The 404 page** is labelled "ขออภัย" over its H1 "ไม่พบหน้าที่คุณต้องการ", with `search-x`, and
  has no breadcrumb (spec #432 decisions 6 and 11; Feature 015 #435; `ListHeading` with
  `crumbs={null}`). Its heading block starts 40 px under the header below `sm`, 56 px from `sm` and 72 px
  from `lg`. Under the heading block, 16 px, its sentence "ที่อยู่นี้อาจพิมพ์ไม่ถูกต้อง
  หรือหน้านี้อาจถูกย้ายหรือนำออกแล้ว" at body-large; then the search pill (above), empty, with the
  placeholder "คุณกำลังมองหาอะไร?", up to 640 px from `lg` and with no submit state (decision
  5); then "กลับไปหน้าแรก" to `/` and "ติดต่อเรา" to `/contact` as `/services`' links under its
  lead (`FieldLinks`, below), with no button but the pill's and no "404" numeral. The heading block with its sentence, the pill and the links are 24 px apart
  below `sm` and 32 px from `sm`. Nothing lies over the field's edge: the field ends 48 px under
  the links below `sm`, 64 px from `sm` and 80 px from `lg`, and the page's own 64 px, 80 px from
  `lg`, follow before the footer. Its status, its title in the head, the main navigation marking
  no section, and its words, which never say why the address is not available, stay, and every
  page that answers the site's 404 shows it: an unknown address and a draft, unpublished or
  trashed entry's (`03` §17). With motion allowed the heading block, then the sentence, then the
  pill rise in; the links show at once.
- **The links under the lead.** `/services` has two, "ค้นหาหน่วยบริการสุขภาพที่เกี่ยวข้อง" to the
  directory and "คู่มือและแบบฟอร์ม" to `/documents`, its related pages that are not Services (spec
  #338 "The Service catalog", decision 15), 16 px under the lead: `surface-base` words, semibold,
  at label size and underlined, each with a 16 px `arrow-right`, 44 px high, 24 px apart across
  and 4 px down where they wrap. Under the pointer they keep their colour, as the breadcrumb's
  links on the field: `accent-warm` small text is below 4.5:1 there (§3.2; #339 comment
  6941979791). The 404 page lays the same links, to the Homepage and to `/contact`, under its
  search pill (`FieldLinks`; Feature 015 #435), where they share a row down to 320 px.
- **What follows the heading** lies over the field's lower edge: the field's content ends 128 px
  above the edge from `sm` and 96 px below, and the block that follows (`ListBody`) starts 88 px
  above it from `sm` and 64 px below: the filter form (§7.7) where the list has one, then the cards (§7.3) or
  rows or the empty state, then the pager (§7.6). They are 32 px apart, and each keeps its content and
  behaviour. On `/services`
  the filter form is the block over the edge, then the Service cards (§7.3;
  Feature 011 #340); on `/health/reports` the
  Health Report rows are the block (§7.3; Feature 011 #342), 14 px apart, each one link over the
  whole row, whose ring lies around the row and over the field in the first row, with the lists'
  band. On `/health` the
  block is the two destinations' cards, the Service catalog's (§7.3; Feature 011 #339, Feature 014
  #420), their rings on the card's white, inside its edge. On the About Document pages the block is
  the Document rows (§7.3; Feature 012 #366), 14 px apart, each with its title and its download, whose
  rings lie on the row's white in the first row too; then the pager, or the type's empty state
  or, past the last page, its way back. On `/about/leadership` the block is the leaders' list
  (§7.3; Feature 012 #367), the featured first leader across the row and the others' cards 32 px
  under it, or the empty state; it has no pager, and no card holds a link, so no focus ring meets
  the field. On `/about/personnel` the block is the units' panels (§7.3; Feature 012 #370), 24 px
  apart, or the empty state; it has no pager, and no row holds a link. On `/search` the block is
  the state's empty state, or the groups' card with the results and the pager after it (Feature
  015 #433), its links' rings on that white card; a result's row, 32 px under it, never meets the
  field and has the lists' banded ring all the same (§7.3; #434). Where a first row lies over the field the global `brand-primary`
  ring alone was faint, so a row's ring has a `surface-base` band on both sides
  (`focus-ring-banded`; Product Owner, 2026-11-13: #281 comment 6847783611, item 1, and
  #283 comment 6854670042).
- **Motion** (§8.12): with motion allowed the heading block rises in as the page opens, and the
  lead 0.1 s after it. Each card reveals as it comes into the window (§7.3), and on
  the About Document pages each row (§7.3; Feature 012 #366), on `/health` each tile (§7.3), on `/about/leadership` each leader's card, the
  featured one too (§7.3; Feature 012 #367), and on `/about/personnel` each unit's panel (§7.3;
  #370). The
  breadcrumb, the links under the lead and the 404 page's links, the filter form, the
  empty state and the pager show at once; `/services`' cards reveal as the other lists' cards do (#340), `/health/reports`' rows as the Documents' (#342), and
  `/search`'s result rows as the Health Reports' (Feature 015 #434).
- **Measured** on the development runtime at `fb11b3e`, the head of `009-news-post-redesign`,
  with the demo dataset's six News and five Health Content (#287,
  `docs/evidence/287-news-post-redesign-evidence-round.md`):
  - `scripts/measure-text-contrast.ts` on `/news`, `/news/health` and `/health/content` at 1,440,
    1,024, 768, 375 and 320 px, the lowest reading of each text over the three lists: the lead
    6.45:1 (Health News at 768, 375 and 320 px, Health Content at 375 and 320 px; `/news` 6.63:1 at
    375 px), the H1 6.99:1 (`/news`, 320 px), the breadcrumb's current page 7.00:1 (Health
    Content, 320 px), the label 8.72:1 (Health Content, 320 px) and the breadcrumb's links 9.34:1
    (Health Content, 320 px). The link's words are `brand-primary` on `surface-base`, 6.45:1
    (§3.2).
  - At `8643ef1` (#312), `scripts/measure-text-contrast.ts --all-text` on the deep field of
    `/activities`, `/announcements` and `/documents` at the five widths, the lowest reading of each
    text over the three lists: the lead 6.27:1 (Documents, 375 px; Announcements 6.36:1 at 375 px,
    Activities 6.44:1 at 320 px), the H1 7.39:1 (Documents, 320 px), the label 8.48:1 (Activities,
    320 px), the breadcrumb's current page 8.96:1 (Activities, 320 px) and its links 9.73:1
    (320 px).
  - At `06b4b58` (#339), `scripts/measure-text-contrast.ts --all-text --fold` on the deep field of
    `/health/reports`, `/services` and `/health-services` and on the whole of `/health` at the five
    widths, the lowest reading of each text: the lead 6.45:1 (each page, at 768 px or below), the
    links under `/services`' lead 6.45:1 (320 px), the H1 6.99:1 (`/health-services`, 320 px), the
    label 8.84:1 (320 px), the breadcrumb's links 9.46:1 (`/health/reports`, 320 px) and its
    current page 5.07:1 (`/health-services`, 375 px), and `/health`'s tiles' H2s 16.54:1.
    `scripts/measure-focus-contrast.ts` on `/health`'s two tiles: beside the ring, with its band,
    no pixel under 3:1 at any width, the lowest 5.22:1 from 768 px and 2.80:1 on a few blended
    pixels at 375 px; the ring alone over the field read under 3:1 on 56 to 61 % of its pixels,
    which the band answers. Since Feature 014 (#420) `/health` shows its destinations as the
    Service catalog's cards, whose readings §7.3 and §9.9 give.
  - At `fad2249` (#340), the same on the whole of `/services`, with the demo dataset's nine Services
    and with a full first page of twelve synthetic ones (`lists-by-count.ts`, `LIST_COUNT=24`): a
    Service card's summary 5.07:1 where it crosses the corner circle (1,024 and 768 px) and 5.66:1
    on the card's white, its name 14.82:1 (375 and 320 px), the form's button 6.45:1 and the
    pager's "หน้า 1" under the last row 4.69:1 (each width). `scripts/measure-focus-contrast.ts` on
    the first card: its ring lies on the card's white, under it 5.78:1 at the lowest and beside it
    4.35:1 (1,440 px), no pixel under 3:1 at any width.
  - At `7dd9722` (Feature 012 #366), `scripts/measure-text-contrast.ts --all-text --fold` on the
    whole of `/about/policies`, `/about/plans`, `/about/results` and `/about/policies?page=2` with
    the demo dataset's Documents, and of `/about/plans` with a full first page of twenty-one
    synthetic plans and its second page (`scripts/screenshot-fixtures/about-contact-cases.ts`,
    `CASE=plans-full`), at the five widths, the lowest reading of each text: the lead 6.36:1
    (`/about/policies`, 320 px), the H1 6.80:1 (`/about/results`, 320 px), the label 8.48:1
    (320 px), the breadcrumb's links 9.34:1 and its current page 6.52:1 (`/about/results`,
    320 px); a row's facts line and summary 4.97:1, the tile's "PDF" 10.94:1 on the light tile (#418: `scripts/measure-text-contrast.ts --all-text --fold` at `2d2b027`), the download's words
    6.45:1, "ถูกแทนที่แล้ว" 7.75:1 and the title 16.54:1 (§7.3); the pager's
    "หน้า 1" under the last row 4.69:1 and its links 6.45:1; a page past the last, the empty
    state's message 16.54:1 and "กลับไปหน้าแรกของรายการ" 6.45:1. `scripts/measure-focus-contrast.ts`
    on the first row's title and download on each page: both rings lie on the row's white, under
    them 6.45:1 (the title on `/about/results` 5.04:1 from 768 px) and no pixel under 3:1 at any
    width, beside them 4.69:1 or more but a few blended pixels at the title's ring on
    `/about/results` from 768 px, 1.44:1. `scripts/capture-screenshots.mjs`, the pages' heights in
    px at 1,440, 1,024, 768, 375 and 320 px with the demo dataset: `/about/policies` 900, 900,
    1,039, 1,023 and 1,149, where it was 900, 900, 925, 1,129 and 1,295 at `00ab334` (#366's before
    screenshots); `/about/plans` 900, 900, 1,037, 1,051 and 1,177, where it was 900, 900, 927, 1,071
    and 1,297; `/about/results` 900, 900, 900, 900 and 959, where it was 900, 900, 900, 900 and
    1,013; the full first page of plans 3,569, 3,569, 4,727, 4,549 and 4,675, where it was 4,005,
    4,005, 4,037, 5,127 and 5,473.
  - At `81dc941` (Feature 012 #367), `scripts/measure-text-contrast.ts --all-text --fold` on the
    whole of `/about/leadership` with the demo dataset's two leaders, both with a picture, and with
    `scripts/screenshot-fixtures/about-contact-cases.ts`' `leadership-six` (six leaders, two
    without a picture) and `leadership-one`, at the five widths, the lowest reading of each text:
    the lead 6.36:1, the H1 8.03:1, the label 8.60:1, the breadcrumb's links 9.34:1 and its
    current page 8.60:1 (320 px); the featured card's name 16.54:1, its position 6.45:1 and its
    unit 4.97:1; another card's name 16.12:1, its position 4.97:1 and its unit 6.45:1; "ช่องทางติดต่อ"
    4.97:1 and the contact 16.54:1 (every width). No card holds a link or a control, so no focus
    ring meets the field. `scripts/capture-screenshots.mjs`, the page's heights in px at 1,440,
    1,024, 768, 375 and 320 px: with the demo dataset 1,039, 1,115, 1,097, 1,185 and 1,397, where it
    was 900, 900, 900, 979 and 1,191 at `00ab334` (Feature 012's before screenshots);
    `leadership-six` 1,265, 1,417, 1,581, 1,945 and 2,395, where it was 951, 1,051, 1,225, 1,693 and
    2,169; `leadership-one` 900, 900, 900, 973 and 1,163, where it was 900, 900, 900, 900 and 993.
  - At `fbc27a6` (Feature 012 #370), `scripts/measure-text-contrast.ts --all-text --fold` on the
    whole of `/about/personnel` with the demo dataset's six Personnel in three units and with
    `scripts/screenshot-fixtures/about-contact-cases.ts`' `personnel-many` (22 staff in five units,
    three without one), at the five widths, the lowest reading of each text: the lead 6.36:1, the
    H1 8.03:1, the label 8.48:1, the breadcrumb's links 9.34:1 and its current page 8.60:1
    (320 px); a unit's H2 and a name 16.54:1, a position 4.97:1, "ช่องทางติดต่อ" 4.97:1 and the
    contact 16.54:1 (every width). No row holds a link or a control, so no focus ring meets the
    field. `scripts/capture-screenshots.mjs`, the page's heights in px at 1,440, 1,024, 768, 375
    and 320 px: with the demo dataset 1,348, 1,348, 1,470, 1,640 and 1,866, where it was 1,243,
    1,307, 1,417, 1,757 and 2,103 at `00ab334` (Feature 012's before screenshots);
    `personnel-many` 2,533, 2,625, 3,053, 4,055 and 5,081, where it was 2,723, 3,087, 3,845, 5,805
    and 6,545.
  - `scripts/capture-screenshots.mjs`, the pages' heights in px at 1,440, 1,024, 768, 375 and
    320 px: `/news` 1,801, 1,765, 2,242, 1,791 and 1,917, where it was 1,501, 1,494, 2,030, 3,447
    and 3,449 at `668d3e5` (#281's before screenshots); Health News 1,945, 1,909, 1,969, 1,777 and
    1,973, where it was 1,607, 1,600, 2,110, 3,131 and 3,217; Health Content 1,885, 1,819, 1,939,
    1,673 and 1,943, where it was 1,551, 1,540, 2,024, 2,929 and 3,011. A first page at the widths
    below 640 px is shorter than it was, since a card is a compact row there (§7.3).
  - `scripts/capture-with-fixtures.ts` with `scripts/screenshot-fixtures/news-list.ts`, `/news`
    with synthetic News, the same five widths: a first page of twelve with a second page after it 2,703,
    2,583, 3,462, 2,709 and 2,835 px, and that second page 2,345, 2,237, 3,078, 2,549 and 2,675;
    twelve News alone, with no pager, 2,627, 2,507, 3,386, 2,595 and 2,721; three 1,373, 1,289, 1,437, 1,309 and 1,435; two 1,015, 981, 1,437, 1,155 and
    1,281; one 1,041, 1,041, 1,019, 1,021 and 1,147.
- `testListOnField` (`tests/browser/public.helpers.ts`) reads the heading's parts, their
  order and colours and the H1's size on both sides of 640 and 1,024 px (`testHeadingOnField`),
  the list with no item, what follows over the edge with each empty
  state, the keyboard from the breadcrumb, the motion and the page without JavaScript;
  `public-filter-form.spec.ts` reads the form over the edge on the lists that have it there.
  Since Feature 011 #339 `public-services.spec.ts` and, for
  `/health/reports`, `public-health.spec.ts` take `testListOnField`, `/services` with its links
  under the lead (`leadLinks`: on the field after the lead, in the keyboard's order after the
  breadcrumb, shown at once), and `public-filter-form.spec.ts` reads `/services`' form over the edge;
  `/health` takes `testHeadingOnField` alone, with its own cases for its tiles over the edge, their
  layout at seven widths, their reveal and the page without JavaScript. Since Feature 012 #366
  `public-about.spec.ts` takes `testListOnField` for each About Document page, with its own cases
  for the field's ring on both sides of 1,024 px and the rows' parts, attention labels and
  downloads. Since #367 `public-personnel.spec.ts` takes `testHeadingOnField` for
  `/about/leadership`, with its own cases for the field's glow and ring (`readListField`, which
  the About Document pages' case shares), the cards over the edge, the cards by count and width,
  their reveal, the empty state over the edge and the page without JavaScript. Since #370 it takes
  `testHeadingOnField` for `/about/personnel` too, with its own cases for the field's glow and
  ring, the panels over the edge, the panels and their rows by count and width, a panel's and a
  row's look, their reveal, the empty state over the edge and the page without JavaScript.
  Since Feature 015 #435 `public-shell.spec.ts` reads the 404 page: its parts on the field in
  order, their gaps and colours at both sides of 640 px, the field's glow and ring
  (`readListField`), its room above and below and the footer under it at both sides of 640 and
  1,024 px with nothing over the edge, the search pill's names, placeholder, width and submit, the
  links (`expectFieldLinks`, which `/services`' case shares), the motion and the page without
  JavaScript; `expectSiteNotFound` reads its whole main content in every suite's case of a missing,
  draft, unpublished or trashed entry, so no case reads differently.

### 7.9 The light hero of an inner page, and the lists on it

Feature 021's inner pages open on the light hero (spec #692 "The hero (every page)"), first `/news` and
Health News (#698), then a News item's page and a Basic Page (#699; §9.3, §9.9), then the Health
Content list and its pages (#700; §9.14), then the Activities list and an Activity's page (#701; §9.2), then the Announcements list (#702) and an Announcement's page (#704; §9.4), then the Documents list and a Document's page (#705; §9.5), then the Health Service Directory and a Health Service's page (#706; §9.8). Its pieces are shared: the other pages take them with their own tickets, in place
of the deep field (§7.8), `Pagination` (§7.6), `EmptyState` and, where a list has chips, `FilterForm`
(§7.7).

- **The hero** (`InnerHero`) lies on the Homepage's band (`HeroBand` with `inner`, §8.1), lower than
  it: 12 px over the breadcrumb, 52 to 96 px under the last part and a wave 36 to 84 px high, both with
  the window. The wave is in the colour of the section under it. On it, one under another: the
  breadcrumb, on one line but for a long trail on a phone and a large text size (§7.5), the H1 in `page-title`, `brand-dark`, the lead in `copy`,
  `text-primary`, and what the page adds, such as chips. An item's page has its date over the H1 and, in
  the lead's place, the summary staff wrote, with its line breaks, a long web address wrapping anywhere,
  736 px wide at most; an Activity's has when and where it was held there (§9.2), an Announcement's its types over the H1 and its state and dates under it (§9.4), and a Document's its type over the H1 and its status and the next one between the H1 and the summary (§9.5), and a Health Service's its type, its status and its official name at the same places (§9.8). It has two forms:
  - **with a card,** on a first page that has an item to lead with and on an item's page with a
    picture or, an Announcement's, with files, on a Document's page, on a Health Service's with a place, hours or a contact, and on the Documents list and
    the Health Service Directory, whose card is their filter form (§7.7): the words at the left and the card
    at their right from `lg`, 45 to 55 with 56 px between, and the card 36 px under the words below it. On the two pages of the Health Services it is 36 to 45 px under them, clear of the drawing at its corner (Product Owner, 2026-12-30: #706 comment 8212965762). A Health Service's facts, under the words from `lg`, are under the card below it (§9.8);
  - **centred,** without one: the words are one centred column and, from `lg`, drawings of 92 px stand
    around it, the upper two 7 % of the window from its sides (Product Owner, 2026-12-28: #699 comment
    8151526250, item 3).
- **The hero's card** (`HeroCard`) is the Homepage's Featured card (§8.1), which is the same
  component: one link that holds a label in an `accent-warm` pill, the date, the title as an H2,
  "อ่านรายละเอียด", or on the Activities "ดูกิจกรรมนี้", and the picture whole, or its words alone without a picture, and a drawing at its
  upper right corner and its lower left one. An item's page has a card of its picture alone, with the same
  drawings (`HeroPicture`, §9.3), and an Announcement's and a Document's one of its files, and a Health Service's one of its place and contact (`HeroDetailsCard`, §9.4, §9.5, §9.8).
- **Chips** (`ChipRow`, a row of `Chip`) are links, so a choice works without JavaScript and is in the
  address. In the hero a chip is `surface-base`, 44 px high or more, `15` at 500, with a 1 px
  `border-default` edge that turns `brand-primary` under the pointer. The chosen one, which has
  `aria-current`, is `brand-dark` with `surface-base` words, and under forced colours its edge is
  3 px where another's is 1 px. The Health Topics of a News item or a Health Content, and an Announcement's types, lead to lists, so none is chosen there. A row is a navigation landmark with a name, 8 px between its chips, and wraps.
- **The pager** (`Pager`) has the words, the addresses and the parts of §7.6 in a new look: "หน้า N"
  between two pills of `brand-dark` with `surface-base` words, 48 px high, `brand-primary` under the
  pointer, centred and 24 px apart, 28 to 48 px under the cards. Below `sm` the number keeps a row of
  its own over the links (§7.6), 12 px apart.
- **The empty state** (`EmptyPanel`) is a white card with a dashed 1 px `border-default` edge, radius
  24, on `bg-page`: a drawing of 88 px, the message and, where there is a way on, a link as the
  pager's.

**The two News lists** (`NewsListPage`; spec #692 "News and Health News"):

- `/news` has the H1 "ข่าวประชาสัมพันธ์", and its title in the head, the menu and the breadcrumb stay
  "ข่าวสาร" (spec #280 "Decisions", 3). Health News, `/news/health`, is "ข่าวสุขภาพ" in all of them.
- **The views** are two chips, "ข่าวทั้งหมด" and "ข่าวสุขภาพ", the page's own chosen, also on a later
  page and in a narrowed view.
- **The topics,** on Health News, are a second row after the words "ประเด็นสุขภาพ": "ทุกประเด็น", which
  leads to the whole list and is chosen while no topic narrows it, then a chip for each Health Topic
  that published News carries (`offeredTerms`), at `/news/health?topic=<slug>` (Product Owner,
  2026-12-28: #698 comment 8138046527, item 1). With no topic offered the row and its words are left
  out. A topic no News carries matches nothing, and then no topic is chosen.
- **A first page that no topic narrows** has the newest News in the hero's card with the label
  "ล่าสุด", and does not repeat it: the others, eleven of the twelve a page holds, follow as picture
  cards (§7.3) under the H2 "ข่าวก่อนหน้านี้" (`SectionTitle`), on white. The cards, and the empty
  state, have 28 to 56 px over and under them. One News alone has no heading and no section under the
  hero, only that room before the footer. A later page and a narrowed view have the centred hero and every
  News as a card, with no heading (`src/lib/list-first-page.ts` `newestApart`).
- **The drawings:** on `/news` `megaphone` and `heart` at the card's corners, and `heart`, `leaf`,
  `shield` and `megaphone` around the centred words. On Health News `heart` and `megaphone` at the
  card's, and at the centred hero's two upper corners alone, since a row of topics can be as wide as
  the column.
- **The empty state** shows the drawing `news` with "ยังไม่มีข่าว" or "ยังไม่มีข่าวสุขภาพ"; for a topic
  that matches nothing "ไม่พบข่าวสุขภาพในประเด็นนี้" with "ดูข่าวสุขภาพทุกประเด็น"; and past the last page
  "ไม่พบข่าวในหน้านี้" with "กลับไปหน้าแรกของรายการ". There is no pager with it.
- **Motion:** the hero, the pager and the empty state show at once; the drawings play their round, and
  the heading and each card reveal (§8.12).
- `tests/browser/public-news.spec.ts` reads both lists, and `public-pagination.spec.ts`,
  `public-breadcrumb.spec.ts` and `public-cards.spec.ts` the pager, the breadcrumb and the cards' links.

**The Health Content list** (`/health/content`; Feature 021 #700; spec #692 "Health Content list"):

- **The hero** is centred on every page of the list, also the first: the newest item has no place of its
  own. It holds the H1 "ความรู้สุขภาพ", the lead and the topics, with `heart` and `syringe` at its two
  upper corners alone, since a row of topics can be as wide as the column.
- **The topics** are one row of chips: "ทุกประเด็น", which leads to the whole list and is chosen while no
  topic narrows it, then a chip for each Health Topic that published Health Content carries
  (`offeredTerms`), at `/health/content?topic=<slug>`. The row's name, "ประเด็นสุขภาพ", is for assistive
  technology and not in sight. With no topic offered the row is left out. A topic no Health Content
  carries matches nothing, and then no topic is chosen.
- **The items** are text cards (§7.3), whole at every width, on white with `bg-page` as their ground and an
  H2 as their title, with 28 to 56 px over and under them; twelve to a page.
- **The pager** keeps the topic in its addresses, and so does the canonical address.
- **The empty state** shows the drawing `book` with "ยังไม่มีความรู้สุขภาพ"; for a topic that matches nothing
  "ไม่พบความรู้สุขภาพในประเด็นนี้" with "ดูความรู้สุขภาพทุกประเด็น"; and past the last page
  "ไม่พบความรู้สุขภาพในหน้านี้" with "กลับไปหน้าแรกของรายการ". There is no pager with it.
- **Motion:** as on the News lists, and each card reveals (§8.12).
- `tests/browser/public-health.spec.ts` reads the list, `public-breadcrumb.spec.ts` the breadcrumb under
  three ancestors and `public-cards.spec.ts` the cards' links.

**The Activities list** (`/activities`; Feature 021 #701; spec #692 "Activities"):

- **A first page** has the newest Activity in the hero's card with the label "ล่าสุด", when it was held,
  else its publication, its title, "ดูกิจกรรมนี้" and its picture, and does not repeat it: the others,
  eleven of the twelve a page holds, follow as photo cards (§7.3) under the H2 "กิจกรรมก่อนหน้านี้", on
  white, with 28 to 56 px over and under them. One Activity alone has no heading and no section under the
  hero, only that room before the footer. A later page has the centred hero and every Activity as a card,
  with no heading (`src/lib/list-first-page.ts` `newestApart`).
- **The hero** holds the H1 "กิจกรรม" and the lead. The list has no chips and no filter.
- **The drawings:** `camera` and `heart` at the card's corners, and `heart`, `leaf`, `camera` and `people`
  around the centred words.
- **The empty state** shows the drawing `camera` with "ยังไม่มีกิจกรรม", and past the last page
  "ไม่พบกิจกรรมในหน้านี้" with "กลับไปหน้าแรกของรายการ". There is no pager with it.
- **Motion:** as on the News lists (§8.12).
- `tests/browser/public-activities.spec.ts` reads the list, and `public-cards.spec.ts` the cards' links.

**The Announcements list** (`/announcements`; Feature 021 #702; spec #692 "Announcements list" and "New
rules" 2):

- **The hero** is centred on every page of the list. It holds the H1 "ประกาศ", the lead and the types, with
  `megaphone` and `shield` at its two upper corners alone, since a row of types can be as wide as the
  column.
- **The types** are one row of chips: "ทั้งหมด", which leads to the whole list and is chosen while no type
  narrows it, then a chip for each type that a published Announcement carries, by name in Thai order
  (`src/lib/announcement-types.ts`), at `/announcements?type=<slug>`. The row's name, "ประเภทประกาศ", is
  for assistive technology and not in sight. With no type offered the row is left out. A type no
  Announcement carries matches nothing, and then no type is chosen; an empty `?type=` is the whole list.
- **The Announcements** are date-tile rows (§7.3) in one panel on `bg-page`, the current ones first and
  then the closed ones, twenty to a page, with 28 to 56 px over and under it. A row names its type only
  under "ทั้งหมด".
- **The pager** keeps the type in its addresses, and so does the canonical address.
- **The empty state** shows the drawing `megaphone` with "ยังไม่มีประกาศ"; for a type that matches nothing
  "ไม่พบประกาศในประเภทนี้" with "ดูประกาศทุกประเภท" (Product Owner, 2026-12-29: #702 comment
  8177526607, item 2); and past the last page "ไม่พบประกาศในหน้านี้" with "กลับไปหน้าแรกของรายการ", which
  keeps the type. There is no pager with it.
- **Motion:** the drawings play their round, and everything else shows at once (the same comment, item 3;
  §8.12).
- `tests/browser/public-announcements.spec.ts` reads the list, `public-addresses.spec.ts` its canonical
  addresses, `public-pagination.spec.ts` the pager with a type and `public-cards.spec.ts` the rows' links.

**The Documents list** (`/documents`; Feature 021 #705; spec #692 "Documents"):

- **The hero** holds the H1 "เอกสารเผยแพร่" and the lead, and its card is the filter form (`HeroFilterForm`,
  §7.7) on every page of the list, with `folder` and `document` at its corners: "ประเภทเอกสาร",
  "ประเด็นสุขภาพ" and "ปีงบประมาณ", each only while a published Document gives it a value. With none of the
  three the hero is centred, with the same drawings at its two upper corners.
- **The Documents** are file rows (§7.3) on `bg-page`, an H2 their title, 12 px apart, twenty to a page, with
  28 to 56 px over and under them. A Document's date and its summary are on its own page alone.
- **The pager** keeps the filters in its addresses, and so does the canonical address.
- **The empty state** shows the drawing `folder` with "ยังไม่มีเอกสาร"; for filters that match nothing
  "ไม่พบเอกสารตามตัวกรองที่เลือก" with "ดูเอกสารทั้งหมด"; and past the last page "ไม่พบเอกสารในหน้านี้" with
  "กลับไปหน้าแรกของรายการ", which keeps the filters. There is no pager with it.
- **Motion:** as on the News lists, and each row reveals (§8.12).
- `tests/browser/public-documents.spec.ts` reads the list, `public-filter-form.spec.ts` the form and
  `public-pagination.spec.ts` the pager with a filter.

**The Health Service Directory** (`/health-services`; Feature 021 #706; spec #692 "Health Services"):

- **The hero** holds the H1 "หน่วยบริการสุขภาพที่เกี่ยวข้อง" in `page-title-44`, the lead, and two facts
  (`HeroFacts`, §9.2): "หน่วยบริการ", "n แห่ง", and "พื้นที่รับผิดชอบ", "n ตำบล", which count every published
  Health Service and every Area one has, whatever a search narrows the list to; a count of none is left out
  (Product Owner, 2026-12-30: #706 comment 8207951842, item 4). Its card is the search (`HeroFilterForm`, §7.7),
  with `station` and `heart` at its corners: "พื้นที่รับผิดชอบ", only while there is an Area to offer, and
  "ชื่อหน่วยบริการ".
- **A line** in `15`, `text-primary`, 28 to 56 px under the hero, gives the number that match, the same on every
  page of them (the same item): "ทั้งหมด n แห่ง เรียงตามชื่อ", or for a search "พบ n แห่งใน<Area>", "พบ n แห่ง ที่ชื่อมี “<name>”", or both, "พบ n แห่งใน<Area> ที่ชื่อมี “<name>”" (Product Owner, 2026-12-30: #706 comment 8209719427, item 2).
- **The Health Services** are directory rows (§7.3) in one panel on `bg-page`, 12 px under the line, an H2 their
  name, twenty to a page. One out of service keeps its place among them.
- **The pager** and the canonical address keep the search.
- **The empty state** shows the drawing `station`, with no line over it and no pager: "ยังไม่มีข้อมูลหน่วยบริการ"; for
  a search that matches nothing "ไม่พบหน่วยบริการตามที่ค้นหา" with "ดูหน่วยบริการทั้งหมด"; and past the last page
  "ไม่พบหน่วยบริการในหน้านี้" with "กลับไปหน้าแรกของรายการ", which keeps the search.
- **Motion:** the drawings play their round, and everything else shows at once, as on the Announcements list.
- `tests/browser/public-health-services.spec.ts` reads the list, `public-filter-form.spec.ts` the form, and
  `tests/node/public-directory.test.ts` the line's words.

## 8. Homepage

Source: `current/04-homepage.md` v2.8 and `current/03-sitemap.md` v2.8. The sections, in `04` §3's
order (Feature 021 #694; spec #692 "The Homepage"):

1. Header / navigation / reachable search.
2. The hero: the headline, the site search and Featured (optional; one item, not an autoplay
   carousel; §8.1).
3. Leadership (the first three by Leadership order, in one strip; §8.5).
4. Frequently Used Services (curated, up to 6; §8.4).
5. News (the five newest, the first as the lead story; §8.6).
6. Current Announcements (two groups of up to three dated rows; §8.7).
7. Health Information (Health Topic chips, then the latest 4 Health Content items; §8.8).
8. Activities (the latest five, by when they were held, one large tile and four small cards; §8.10).
9. Quick Access (optional, up to 4 shortcuts to pages of the site or to other websites; §8.11).
10. Contact Summary (one panel with the office's telephone, hours, address, email and official
    channels; §8.11).
11. Footer.

A section with nothing to show is left out. Every section has Feature 021's look (#694 to #697,
#703).

**The section heading** (`SectionTitle`; spec #692 "Section heading") opens each section after the
hero, except the Leadership strip with its own compact heading (§8.5) and the Contact Summary, whose
heading stands in its panel (§8.11): the H2 in `section-heading`,
`brand-dark`; under it, where a section gives one, a lead in `copy`, `text-secondary`; and at its
right a link to the section's own list, `copy` at 600 in `brand-dark` over a 2 px underline at
30 %, with a 16 px `arrow-right`, 44 px high. Under the pointer the underline fills and the arrow
moves 4 px, the arrow only where motion is allowed. The link stands under the heading where both
do not fit one line. No icon tile and no label between slashes: a screen reader hears the section's
name alone. The heading is 20 to 36 px above what follows it, with the window's width. A word the
title keeps whole (§4.1) may break where the heading's row is under 12 rem, which only a visitor's
larger text size makes it. The words:

| Section | H2 | Link |
| --- | --- | --- |
| Frequently Used Services | "บริการประชาชน" | "บริการทั้งหมด" |
| News | "ข่าวประชาสัมพันธ์" | "ข่าวทั้งหมด" |
| Current Announcements | "ประกาศ" | none: each group has its own (§8.7; Product Owner, 2026-12-27: #694 comment 8110346911) |
| Health Information | "ความรู้สุขภาพ" | "ความรู้สุขภาพทั้งหมด" |
| Activities | "ภาพกิจกรรม" | "กิจกรรมทั้งหมด" |
| Quick Access | "ข้อมูลและเอกสารสำคัญ" | none |
| Contact Summary | "ติดต่อสำนักงาน" | none |

**The grounds and the space.** Under the hero the sections the page shows stand on `surface-base`
and on `bg-page` in turn, the first of them on white, which the hero's wave takes (§8.1). A
section's space is its own, the same above and below: 36 px, 64 px from `md` and 80 px from `wide`,
and for the Leadership strip 20 px and 32 px from `md`.

### 8.1 Hero and Featured

The hero (`HomeHero`; Feature 021 #694; spec #692 "The hero (every page)", "The Homepage") opens
the page without a breadcrumb, on the light band.

- **The band** (`HeroBand`, the `hero-band` utility), which an inner page's hero shares (§7.9), is `surface-soft` with three soft lights:
  `sky` from the upper left, `peach` from the upper right and `plain-visual-to`, a light green, from
  below. It ends in a wave (`HeroWave`), three waves one over another in the colour of the section
  under it, the last one whole. Its text is dark and its focus ring `brand-primary`. Under forced
  colours the lights and the wave go.
- **The words:** the headline "ดูแลสุขภาพ เคียงข้างชุมชน เพื่อคนอำเภอสอง", in `headline`,
  `brand-dark`, on three lines at every width; the subline
  "ค้นหาบริการ ข่าวสาร ประกาศ และความรู้สุขภาพ" in `copy`, `text-primary`; then the search. Both are
  the Product Owner's words (2026-12-27: #692 comment 8115423830). The headline is a paragraph that names the hero; the page's H1 is the site
  title, out of sight.
- **The search** (`HeroSearch`) is a white pill with the `soft` shadow and a 1 px `border-input`
  edge (Product Owner, 2026-12-27: #694 comment 8112994066), up to 520 px wide: a 20 px
  `search` icon, the field with the placeholder "ค้นหาในเว็บไซต์", which also names the field and
  the form, and a `brand-dark` pill button that says "ค้นหา", `brand-primary` under the pointer.
  The field and the button are 44 px high or more. It submits to `/search`. While its field has
  focus the whole pill takes the `brand-primary` ring, 3 px wide and 2 px outside it, and the field
  shows none of its own, where the browser has `:has()` (§7.8); the button has its own ring. Its
  submit state is below.
- **The Featured card** (`HeroCard`, which the News lists' heroes share, §7.9) is one link to the item: a white card, radius 28, with the `lift` shadow. It
  holds the picture, then "เรื่องเด่น" in an `accent-warm` pill, the date the item's own list shows
  it by (a Service has none), the title as the card's H2, and "อ่านรายละเอียด" with a 20 px
  `arrow-right`. Under the pointer it rises 4 px inside its place, and on focus with its focus ring,
  only where motion is allowed. `megaphone` stands at its upper right corner and `heart` at its
  lower left one, 56 to 92 px with the window; each covers the ring where it lies over the card's
  edge. A word the title keeps whole (§4.1) may break where the words' column is under 10 rem,
  which only a visitor's larger text size makes it, so the title stays inside the card at a text
  size of 200 %.
- **The picture** shows whole, never cropped, 440 px high at most: the office's landscape pictures
  are text banners, and its portrait ones are One Pages. Below `sm` it is above the words; from `sm`
  it is at their left, up to 45 % of the card, and from `xl` up to 340 px. **An item without a
  picture** shows its words alone across the card, with no visual in the picture's place (Product
  Owner, 2026-12-27: #694 comment 8110346911), and with room for the two drawings: 48 px under the
  words, 56 px from `sm`, and 2 rem over them where a larger text size leaves the window under
  12 rem.
- **From `lg`** the words stand at the left and the card at their right, 45 to 55 with 56 px
  between; **below it** the card is under the words. Between `lg` and `xl` the headline beside a
  card is `page-title`: at its own size its longest line is wider than the words' column there.
- **With nothing Featured** the words are one centred column, and from `lg` four drawings of 92 px
  stand around them: `heart` and `leaf` at the left, `shield` and `megaphone` at the right. Below
  `lg` none shows.
- The hero shows no summary of the Featured item, no telephone number and no hours.

**The submit state** (spec #239 "Motion and loading"; `HeroSearch`): after submit, the button of
the hero's site search shows a spinner over its word, a 20 px ring in the word's colour with one
quarter open, and keeps its size; a further submit is ignored until the page changes (#246 comment
6816725778, item 3). The mark is taken off when the page is shown again from history, as after the
browser's back button, and after ten seconds, so a result that never opens in the window (a stopped
load, one opened in another tab) does not leave the form shut. The spinner turns only under
`prefers-reduced-motion: no-preference`. This is the Homepage's one script, inline at its end, and
one of the site's three (the others are the Feedback page's copy button, §9.12, and the lightbox,
§9.13); without JavaScript the form submits as a plain form. The search pill on `/search` and on the
404 page has no submit state, and neither page has a script (spec #432 "The search pill"; Feature
015 #433, #435).

### 8.2 Phones

Below 640 px every section keeps its order (Product Owner: "โอเค เฉพาะหน้าแรก"; `04` §15).

- A section has 36 px above and below it, and the Leadership strip 20 px (§8).
- The Leadership strip's people, the Frequently Used Services and the Quick Access tiles go one to a
  row, the Services with their whole summaries (§8.4, §8.5, §8.11).
- The Activities show the large tile across the row, then the small cards as rows, each with its date
  (§8.10).
- Health Information shows its four Health Content items one to a row, each with its topic and its
  title alone, as it does up to 768 px (§8.8).
- The Contact Summary's halves stand one over the other, as they do up to 1,024 px (§8.11).
- News shows the lead and all four rows (§8.6).
- The two groups of Announcements stand one over the other, as they do up to 1,024 px (§8.7).

The Homepage's height moves with the titles and the number of items.

### 8.3 ITA in V1; Dashboard deferred

ITA is in V1 (spec #121, ADR 0006). Dashboard stays deferred, and **deferred ≠ removed or
cancelled**: it remains in Songhealth's longer-term direction, and its concepts stay in the Figma
file, which is kept unchanged (ADR 0007).

| Area | V1 live/public version | Future state |
| --- | --- | --- |
| ITA | `/ita`, `/ita/{fiscal-year}` and `/ita/{slug}`; "ITA" is the main navigation's last item; Quick Access may point to `/ita`; no Homepage section of its own (`03` §2 and §11, `04` §10.1) | None: the pages below are live |
| Dashboard | No V1 `/dashboard` route, main navigation link or Homepage shortcut | Its Figma concepts, for a separately approved future scope |

**The ITA pages have no Figma concept.** They use the site's tokens and components (§3.1, §7) in
the looks the Product Owner picked from Feature 013's prototype (spec #392 decisions 11 to 13;
`docs/prototypes/ita-redesign.md` on the branch `prototype/ita-redesign`):

- **Landing `/ita`** (Feature 013 #393; spec #392 "The ITA landing", decisions 2, 7, 9 and 11;
  prototype P1 B): the list heading on the deep field (§7.8), the label "ITA" and `shield-check`
  over the H1 "การประเมินคุณธรรมและความโปร่งใส (ITA)", and the GLOSSARY lead. Over the field's
  lower edge, a card per fiscal year that has a published MOIT, newest first (`ItaYearCard`): one
  to a row below `sm`, two from `sm` and three from `lg` at any count, 12 px apart below `sm` and
  20 px from `sm`, the cards of a row one height. A card is one link, white with the `card` shadow
  and the `deep` shadow under the pointer, radius 24, 24 px of padding and 28 px from `sm`, its
  parts 20 px apart from top to bottom:
  - a 52 px tile on the section heading's gradient (`brand-primary` to `brand-dark`, radius 16, the
    `tile` shadow) with the 24 px `calendar-check` in `accent-warm`;
  - "ปีงบประมาณ" at label size in `text-secondary`, and under it the year as an H2 at H2 size in
    `text-primary`, `brand-primary` under the pointer;
  - "ตัวชี้วัด n รายการ" at label size, semibold, in `brand-primary`, with a 20 px `arrow-right` at
    the row's right end at every width;
  - a 160 px `surface-soft` circle at the lower right corner, 48 px past the card's right edge and
    56 px past its lower edge, which cut it.

  The tile, the icons and the circle are decorative: the link is named by "ปีงบประมาณ", the year
  and its count. Its focus ring has the lists' `surface-base` band (`focus-ring-banded`, §3), which
  the `deep` shadow leaves in place under the pointer. Each card reveals as it comes into the window (§8.12). While no MOIT is published, the empty state
  "ยังไม่มีข้อมูล ITA" lies over the field's edge and shows at once.
- **Year `/ita/{fiscal-year}`** (Feature 013 #394; spec #392 "A fiscal year's page", decisions 2
  and 12; prototype P2 A): the list heading on the deep field (§7.8), the label "ITA" and
  `calendar-check` over the H1 "ITA ปีงบประมาณ พ.ศ. YYYY", and the lead. Over the field's lower
  edge, the year's published MOITs by number in an ordered list, a row each (`ItaMoitRow`), 14 px
  apart. A row is white with the `card` shadow and the `deep` shadow under the pointer, radius
  22, 12 px of padding and from `sm` 18 px above, below and at the left and 22 px at the right.
  Its parts lie in one line at every width, 14 px apart and 22 px from `sm`:
  - the row's light tile (`RowTile`, §7.3: 68 px with radius 14 below `sm`, 92 px with radius 18
    from `sm`, flat `surface-soft`; Feature 014 #418) with "MOIT" at small size, semibold, in
    `brand-dark` (§3.2) over the number at H3 size, H2 size from `sm`, in `brand-primary`,
    unchanged under the pointer and under focus; "MOIT" reads 10.94:1 and the number 5.78:1 at
    the five widths (#418: `scripts/measure-text-contrast.ts --all-text --fold` on `/ita/2570` at
    `2d2b027`);
  - the title as an H2 at body size, body-large from `sm`, semibold, in `text-primary`, shown whole
    on as many lines as it needs, a link as wide as its words that is underlined and
    `brand-primary` under the pointer; 4 px under it the facts line at small size in `text-secondary`, "หลักฐาน n รายการ",
    then " · ปรับปรุงล่าสุด" and the date when staff set it, wrapping where the column ends;
  - from `sm` a 20 px `arrow-right` in `brand-primary` at the row's right end; below `sm` none.

  The tile and the arrow are decorative: the title's link carries "MOIT n" for assistive
  technology alone, so it is named "MOIT n" and the title. Only the title is a link, as in a
  Document's row, and its focus ring has the lists' `surface-base` band (`focus-ring-banded`, §3),
  which the row's shadow leaves in place under the pointer. Each row reveals as it comes into the
  window (§8.12).
- **MOIT `/ita/{slug}`:**
  - the Post page's header on the deep field (Feature 013 #395; spec #392 "A MOIT's page: the
    header", decisions 3, 8 and 13; prototype P4; §9.11): the breadcrumb in white,
    "ITA ปีงบประมาณ พ.ศ. YYYY" in the outlined pill, the H1 with "MOIT n" in `accent-warm` and the
    title, no larger than H2 size, the summary, and the counts line: the Evidence count (and how
    many files cannot be served), and "ปรับปรุงล่าสุด" when staff set it;
  - over the field's edge (Feature 013 #396; spec #392 "A MOIT's page: the body over the field's
    edge", decision 13; prototype P3 B; §9.11), the table of contents' panel, then the cards below
    `lg`, and from `lg` the panel 19 rem wide at the left and the cards beside it, 32 px apart.
    The panel is white with the `deep` shadow and opens with "สารบัญ" after a 20 px `list-checks`;
    its links show each top-level Requirement's number and count, as a row that scrolls sideways
    below `lg` and as a column with the title on two lines at most from `lg`, where the panel stays
    in view under the header and scrolls on its own when it is taller than the window;
  - one card per top-level Requirement (`RequirementCard`): a native disclosure, open at first,
    that closes without JavaScript, white with the `card` shadow and radius 24. Its head holds the
    number on the 40 px soft tile (`SoftTile`, a unit's panel's, §7.3), the title as an H2 that
    still reads the number for assistive technology, the count on a `surface-soft` pill and a 16 px
    chevron; its body, under a 1 px rule, the Requirement's pills and each sub-Requirement's
    section under an H3. Evidence before the first Requirement lies in a white card, first in the
    cards' column, or alone over the edge where the MOIT has no Requirement;
  - Evidence as pills: the Round tag unless the Round is "ไม่ระบุรอบ", the label (a file's note
    follows it in parentheses), then what it is: a file's type and size after a download icon,
    "หน้าเว็บของสำนักงาน" with a chevron for a page of this site, the host with "(เว็บไซต์ภายนอก)"
    and an arrow-up-right for another website, or the email address or phone number. A link
    marked current carries "ข้อมูลปัจจุบัน". A file that cannot be served is a dashed pill with
    "ไฟล์ไม่พร้อมให้บริการ" and a "ติดต่อเรา" link;
  - "ตัวชี้วัดก่อนหน้า" and "ตัวชี้วัดถัดไป" cards 24 px below the body (`MoitNeighbours`), each with
    "MOIT n" and the title, within the same fiscal year only, and a 1 px `brand-primary` edge
    under the pointer.

**Release rule:** a deferred card, such as Dashboard's, is never an enabled link in a V1 build,
and no placeholder route is invented. Its public activation needs the Product Owner's
authorization and the matching updates to the higher-priority product and IA documents.

The search field and the Featured text represent real product journeys, not a second search or
static marketing content.

### 8.4 Frequently Used Services

The Frequently Used Services (Feature 021 #695; spec #692 "Service card") follow the Leadership
strip under the section heading (§8). Their card, `ServiceCard`, is the one card with a drawing:
a Health Service's page has it since #706 (§9.8), and the Service catalog, the hubs and `/about` take it with
their tickets.

- **The grid** holds up to 6 cards from their menu, in menu order: three to a row from `lg`, two
  from `sm` and one below, 12 px apart, 16 px from `md` and 24 px from `wide`. Four Services go two
  to a row from `sm`, so no cell is empty. With no Service the section is left out.
- **The ground** is one of six tints, in turn by the card's place among the page's cards:
  `plain-visual-to` (mint), `sky`, `peach`, `procurement-border` (blue), `accent-warm` (sun) and
  `sage`. It runs at 135° from the tint to a mix of 42 % of it with white. Across the lower 62 % lies
  a wave (`CardWave`), two waves in white at 40 %, behind the words. The tint says nothing of the
  Service.
- **The card** has radius 28 and no shadow at rest, is 128 to 216 px high or more with the window's
  width, and has 16 to 28 px of padding, in px so that a larger text size leaves the words their
  room. At the left, in three fifths of the room inside it, stand the name, an H3 in `service-name` and `brand-dark`;
  the whole summary where there is one, at 15 px in `text-primary`, at every width; and a 20 px
  `arrow-right` in a white circle of 40 px. At the right stands the drawing of the Service's icon
  name (§5.1), 80 to 136 px wide with the window and never wider than the other two fifths. Where a visitor's larger text size leaves the card
  under 14 rem the drawing goes under the words.
- **One link** named by the Service's name covers the card, as on the shared cards (§7.3).
- **Under the pointer and on the keyboard's focus** the card takes the `lift` shadow; where motion is
  allowed it also rises 4 px inside its place and its drawing plays one round if it has a moving part (§5.1, §8.12), and under the
  pointer the arrow moves 4 px. A press on the strip the card left still opens it.
- **The focus ring** is `brand-primary`, 2 px outside the card's edge, on the section's ground.
- **Under forced colours** the card has no tint and no wave, and keeps a 1 px edge.

### 8.5 Leadership strip

The Leadership strip (`HomeLeadershipStrip`; Feature 021 #695; spec #692 "The Homepage") is the
first section under the hero (§8), and lies on the section's ground without a card of its own:

- **The people** are the first three Leadership in Leadership order, with the Leadership page's
  tie rule (`src/lib/personnel-directory.ts` `homepageLeadership`), and fewer when fewer exist.
  With none the section is left out.
- **Its heading** is compact: the H2, "ผู้บริหาร", in `card-title` and `brand-dark`. **Its link**,
  "ผู้บริหารทั้งหมด", goes to `/about/leadership` and is a section heading's link (`ListLink`, §8).
- **A person** shows the picture in a circle of 64 px, at every width and text size, cropped from
  its top or around its focal point (§7.3), with no ring; 14 px beside it the shown name as an H3
  at 16 px on a line of 1.35, at 500, in `brand-dark`, and the current assignment at 14 px in
  `text-secondary`. Unit and public contact are not shown, and no person is a link. Without a
  picture the circle is plain `surface-soft`. A word the name keeps whole (§4.1) may break where the
  person's room is under 14 rem, as three side by side have it on a small tablet.
- **From `wide`** the strip is one row, its parts 40 px apart: the heading, the people, the link.
  **Below `wide`** they lie one under another, 14 px apart. The people divide their row equally from
  `sm`, 20 px apart, whether three, two or one show, and go one to a row below it, 12 px apart.

### 8.6 News

News (`HomeNewsLead`, `SmallCard`; Feature 021 #696; spec #692 "The Homepage") follows the Frequently
Used Services under the section heading (§8):

- **The News** are the five newest published News in the lists' order, after the Featured item is
  removed (`04` §7). With none the section is left out.
- **The lead** is the newest. Its picture stands in a frame on `surface-soft`, radius 24 and 36 % of
  the window's width high, 260 px at least and 440 px at most, and shows whole, 14 px inside the frame,
  whatever its shape. Under it, 14 px below, come the date, `14` in `text-secondary`, and the title in
  `lead-title`, whole. The lead has no surface of its own, and no words lie over its picture.
- **The others are rows,** the small card's row at every width (§7.3): a 96 px picture, the date and
  the title in `row-title`, 14 px above and below a 1 px `border-default` line between two rows. All four
  show at every width, their dates too.
- **From `lg`** the lead stands at the left, three fifths of the width, and the rows at its right, 48 px
  apart, both from the top. **Below `lg`** the rows follow the lead, 24 px under it.
- **Fewer than five:** the lead has as many rows as there are. One News alone keeps the lead's place,
  and the place beside it stays empty (Product Owner, 2026-12-27: #696 comment 8120680399, item 3).
- **A missing picture, the link, the pointer, the focus and forced colours** are as on the small
  card (§7.3). A word the lead's title keeps whole may break where its column is under 10 rem.

### 8.7 Current Announcements

The Current Announcements (`HomeAnnouncementGroup`; Feature 021 #703; spec #692 "New rules" 1) stand
in two groups under the section heading "ประกาศ", which has no link and no lead (§8; Product Owner,
2026-12-27: #694 comment 8110346911, item 2):

| Group | Its Announcements | Its link |
| --- | --- | --- |
| "รับสมัครงานและประกาศทั่วไป" | those of every other category, or of none | `/announcements` |
| "จัดซื้อจัดจ้าง" | those whose category, the first `announcement_type` term, is procurement | `/announcements?type=procurement` |

- **The Announcements** are the current ones in the Announcements list's order, without the Featured
  one (`04` §7), and each group shows its first three (`homepageGroups`,
  `src/lib/announcement-types.ts`). A group with none is left out and the other takes the whole row;
  with neither the section is left out.
- **The groups** stand in this order, side by side and equally wide and high from `lg`, one under the
  other below it, 12 px apart, 16 px from `md` and 24 px from `wide`.
- **A group** is a `surface-base` panel, radius 24 with the `soft` shadow. Where the section stands on
  white it has a 1 px `border-default` edge, and on `bg-page` none (Product Owner, 2026-12-29: #703
  comment 8182471285, item 2); under forced colours it always has one. It opens with its name, an H3
  in `card-title` and `brand-dark`, and "ดูทั้งหมด", a section heading's link (§8), at the right, or
  under the name where both do not fit one line: 14 px over them, 10 px under them and 16 px at the
  sides, and 18, 12 and 24 px from `md`. The group's name follows the link's words out of sight, so a
  screen reader hears two different links.
- **A row** is the Announcements list's date-tile row (`DateTileRow`, §7.3) without its type, its title
  an H4, and every row has a 1 px `border-default` line above it. An open one shows "เปิดอยู่", and
  "ปิดรับ" with the date when it closes, as on the list (Product Owner, 2026-12-29: #703 comment
  8182471285, item 1). Its pointer and its focus are the list's too.
- `tests/browser/public-homepage.spec.ts` reads the groups, and
  `tests/node/public-announcement-types.test.ts` their rule.

### 8.8 Health Information

Health Information (Feature 021 #697; spec #692 "Chips" and "Text card") follows the Current
Announcements under the section heading (§8), and is left out while no Health Content is published:

- **The chips** (`Chip`): one for each Health Topic the Health Content list offers
  (§7.9; `src/lib/terms.ts` `offeredTerms`), in its order, as a list named "ประเด็นสุขภาพ".
  Each is a pill link to `/health/content?topic=<slug>`, the list narrowed to that topic: `15` at
  500 in `text-primary` on `surface-soft`, with a 1 px `border-default` edge that turns
  `brand-primary` under the pointer, and 16 px of padding at its sides. It is 44 px high or more: a
  long label wraps inside it. The row wraps, 8 px apart, 24 px over the cards. With no topic offered
  the row is left out.
- **The cards** are text cards (§7.3) of the latest 4 Health Content items, or of as many as there are:
  two to a row from `md`, 16 px apart and 24 px from `wide`, and one to a row below, 12 px apart, where
  a card shows its topic and its title alone. With one or three the free place at the right stays
  empty.

### 8.9 The Health Service directory

The Homepage has no section for the Health Services (Feature 021 #694; spec #692 "The Homepage"):
the directory is `/health-services` (§7.9), which the menu opens (`04` §9).

### 8.10 Activities

The Activities (`HomeActivityTile`, `SmallCard`; Feature 021 #696; spec #692 "The Homepage") show,
under the section heading (§8), the latest five by when they were held, else by their publication, at
every width, fewer when fewer exist; with none the section is left out.

- **Five** are one large tile, the newest, and four small cards (§7.3). From `lg` the grid has four
  columns: the small cards two by two at the left, and the large tile at the right over two columns and
  both rows, as high as they are. From `sm` to `lg` the large tile spans the row above the cards two by
  two; below `sm` the cards are rows under it. The space between two is 12 px, 16 px from `md` and
  24 px from `wide`.
- **Fewer than five** are all small cards, with no large tile, in the same places: four to a row from
  `lg`, two from `sm` and rows below. They keep their size, and the free places at the right stay empty
  (Product Owner, 2026-12-27: #696 comment 8120680399, item 3, in place of #247 comment 6820174924).
- **The large tile** is its picture, radius 24, with the date and the title over its lower part, the
  one place on the site where Feature 021 lays words over a picture. It is 260 px high at least, takes
  its height from the cards beside it and its own words, never from its picture, and grows with a
  long title, 80 px of the picture clear above the gradient.
  - **The gradient** goes from clear to `brand-dark`, 75 % at 52 px, above the first line, and 92 % at
    the foot. The date, `14`, and the title, `large-tile-title` and never cut, are `surface-base` on it,
    20 px from the sides and 18 px from the foot; §3.2 has their contrast over a white picture.
  - **The picture** follows the small card's rule: a portrait one shows whole on `surface-soft`, with the
    words over its lower part (the same comment, item 4). Without one the ground is `brand-dark`, with a
    48 px `accent-warm` tile near its top that holds a 24 px `camera` (item 2).
  - **The link, the pointer and the focus** are the small card's. A layer inside the tile clips the
    picture and the link lies beside it, so the focus ring is whole; under forced colours that layer
    has a 1 px edge.

### 8.11 Quick Access and the Contact Summary

**Quick Access** (`HomeQuickLink`; Feature 021 #695; spec #692 "The Homepage", confirmation 4) shows
up to four shortcuts from its menu, in menu order, before the Contact Summary, and is left out while
the menu is empty.

- **The grid** goes by the count: one to a row below `sm` and three from it; two go two to a row from
  `sm`; four go two to a row from `sm` and four from `lg`. The tiles stand as far apart as the
  Services (§8.4), and those of a row share one height.
- **A tile** is one link: a drawing of where it leads (§5.1), 56 px, and the menu entry's label
  alone, plain text under the section's H2, in `tile-label`, Mitr and `brand-dark`. It is quieter
  than a card with a drawing: radius 20, a 1 px `border-default` edge, 16 px of padding, 18 by 20 px
  from `sm`, and the ground its section does not stand on, `bg-page` on a white section and
  `surface-base` on a `bg-page` one.
- **The label** stands 16 px beside the drawing, and 10 px under it in a tile less than 16 rem wide,
  where a word the label keeps whole (§4.1) would not fit beside it (Product Owner, 2026-12-27:
  #695 comment 8115974934, item 3).
- **To another website** the label ends in a 16 px `arrow-up-right`, and assistive technology hears
  "(เว็บไซต์อื่น)" after it. It opens in the same tab.
- **Under the pointer and on the keyboard's focus** the edge turns `brand-primary` and the tile rises
  4 px with the `lift` shadow, its focus ring with it (Product Owner, 2026-12-28: #697 comment
  8132826995, item 3), and its drawing plays one round (§8.12). With reduced motion preferred it keeps
  its place and its drawing stands still. The link reaches down over the strip the tile left, as a
  card with a drawing does (§8.4).

**The Contact Summary** (`HomeContactCard`; Feature 021 #697; Product Owner, 2026-12-28: #697 comment
8132826995, item 1) is one panel in two halves, always shown. Its heading, "ติดต่อสำนักงาน" in
`section-heading`, stands inside it, where the other sections have theirs above (§8):

- **The panel** is `surface-base`, radius 28, with a 1 px `border-default` edge and the `soft` shadow.
  Its halves stand side by side, equally wide, from `lg`, and one over the other below.
- **The first half** lies on a light green ground, `surface-soft` to `plain-visual-to` at 135°, with 24
  to 56 px of padding: the heading; the telephone number in `telephone-large`, Anuphan and
  `brand-dark`; the opening hours in `text-secondary-on-soft`; and two buttons, "ร้องเรียนและเสนอแนะ"
  to the Feedback page, `surface-base` on `brand-dark`, and "ข้อมูลติดต่อทั้งหมด" to `/contact`,
  `brand-dark` with a 2 px edge. The buttons are pills 48 px high, 12 px apart, each with a 20 px
  `arrow-right` at its end.
- **The second half**, on the panel's white, has up to three rows with a `border-default` line between
  two: the address with the "เปิดแผนที่" link under it, the email, and the official channels, side by
  side and wrapping. A row opens with a 20 px icon in `brand-primary`; the channels share one `globe`,
  and none has a brand mark. The links are `brand-dark`, underlined and 44 px high.
- **What is not set is left out.** With no address, coordinates, email or channel the first half has the
  panel to itself; without a telephone number or hours the heading and the buttons stay. A number or
  an email is a link while it is one, and plain text otherwise.
- **For assistive technology** "โทรศัพท์" and "เวลาทำการ" stand before the number and the hours, and a
  row is a pair of a `<dl>` whose name ("ที่ตั้ง", "อีเมล", "ช่องทางทางการ") only it reads. A link to a
  map or a channel says that it opens in a new tab, and a channel that it leaves the site.
- No map is embedded, and no stand-in for one is shown; the office summary is the page's description
  and is not repeated here. Under forced colours the panel and its buttons keep their edges.

### 8.12 Motion and loading

Sources: spec #239 "Motion and loading", whose prototype's motion the Product Owner took as it was
(#239 comment 6786631899), and spec #692 "Motion". It is CSS alone, in `src/styles/global.css`: the
page's one script stays the submit state (§8.1).

- **The hero's drawings play one round** as the page opens (`drawing-move`; #694), on the Homepage and
  in an inner page's light hero (§7.9; #698): from 0.25 s and
  for 1.5 s the heart beats and its sun rises and settles, the leaf sways and the wind under it
  drifts, each by 8 units of the drawing's 120, the shield's check grows into place and its spark
  twinkles, and the megaphone's sound draws in and spreads again. Until its round starts a part
  stands as the round's first frame.
  A part changes its `scale`, `rotate` or `translate` alone, and then stands still. The hero's
  words, its search and its card have no entrance.
- **A card's and a tile's drawing waits** (`drawing-on-point`; #695; Product Owner, 2026-12-27: #695
  comment 8115974934, item 1). It stands still as the page opens and as the card comes in, and plays
  one round of 0.9 s when the pointer comes over the card or the keyboard's focus reaches it. The
  parts move as the hero's do, and besides: the syringe's plunger pushes and its drop falls, the
  magnifying glass passes over the ITA's list, a pin lands on the map and the telephone rings.
- **A section's reveal.** A section's heading and each of its cards, rows or tiles rise 28 px and
  fade in as they come into the window, over the first 60 % of their way in (90 % for a Service
  card, which can be partly in the window when the page opens). The Leadership strip, each group of
  Announcements, the Health Topic chips and the Contact Summary's panel, its heading in it, each reveal as
  one piece. The reveal runs only where the
  browser has scroll-driven animation (`@supports (animation-timeline: view())`); elsewhere every
  section shows whole from the start. A part that holds the keyboard's focus shows whole at once:
  focus scrolls a link only just into the window, where a tall piece such as the Leadership strip
  on a phone has barely begun its reveal. A press focuses a link too, and the reveal goes on as it
  was, so the link keeps its place under the press (`:has(:focus-visible)`, not `:focus-within`;
  #555). A text field takes a press as it takes the keyboard's focus, so its part shows whole at
  once; and where a link of the part holds the keyboard's focus while the part is still coming in, a
  press on another link there resumes the reveal and can miss that link. The stylesheet writes the
  reveal as longhands: lightningcss 1.33.0, the build's minifier, folds `animation-timeline` into an
  `animation` shorthand, which Chromium 153 drops whole (`npm run build:check` with the reveal
  written as a shorthand, then the built stylesheet loaded in Playwright's Chromium, 2026-11-12:
  `CSS.supports("animation", "linear backwards rise-in view()")` is false, and with the longhands
  the computed `animation-timeline` is `view()`). The browser suites cannot see this: the
  development runtime serves the stylesheet unminified. `npm run build:check` reads the built
  stylesheets for it (`scripts/check-built-styles.ts`).
- **The decorations stand still** after the drawings' round: the lights of the hero's band, its
  wave, the deep field's glow and the rings do not move. Nothing on a page moves by itself for
  longer than five seconds, so it needs no control that stops it (WCAG 2.2 SC 2.2.2; Product Owner,
  2026-11-13: #249 comment 6838503280, item 1).
- **A loading picture.** The box of a News or an Activity picture that fills it is `surface-soft`
  with a lighter band of `bg-page` that crosses it three times, every 1.6 s, as the page opens;
  before and after, the box is plain `surface-soft`. The loaded picture covers it. CSS cannot tell that a picture has loaded, so the
  shimmer runs on the page's clock: a picture that loads later, below the window, has the resting
  box behind it. A picture shown whole has a plain frame, where the band would show beside it (§7.3). A
  missing picture's visual has no shimmer, nor has the Featured picture (§8.1) or
  a Leadership portrait (§8.5) (Product
  Owner: the same comment, item 2).
- **A list's motion.** On `/news` and Health News nothing in the hero but its drawings moves, the
  heading "ข่าวก่อนหน้านี้" and each card reveal as a section's do, and the pager and the empty state show
  at once (§7.9; #698), on the Activities list, under "กิจกรรมก่อนหน้านี้" (#701), and on the Health Content list and on `/documents`, whose rows reveal, which have no such heading (#700, #705). On `/announcements` the
  panel and its rows show at once too (Product Owner, 2026-12-29: #702 comment 8177526607, item 3), and so do
  the line, the panel and its rows on `/health-services` (#706). On
  `/health`, `/health/reports` and `/services`, since Feature 012 #366 the About Document pages, since #367
  `/about/leadership`, since #370 `/about/personnel`, since #369 `/contact`, since Feature 013 #393
  `/ita` and since #394 a fiscal year's page, the heading block rises 28 px and fades in over 0.8 s as the page opens (`hero-enter`), starting at 0 s, and the lead at 0.1 s (§7.8). Each card
  or row reveals as a section's card does and shows whole while it holds the keyboard's focus. The
  breadcrumb, the filter form, the empty state and the pager show at once
  (`testListOnField`'s motion case; `/health`'s
  tiles reveal since Feature 011 #339, its cards since Feature 014 #420 (`public-health.spec.ts`
  "/health moves only when motion is
  allowed: …"), `/services`' cards without a picture since #340, `/health/reports`' rows since #342 and the About Document pages' rows since Feature 012
  #366, `testListOnField`'s `itemsMove`; `/about/leadership`'s cards, the featured one too, since
  #367, `public-personnel.spec.ts` "with motion allowed each leader's card …", and
  `/about/personnel`'s panels since #370, "with motion allowed each unit's panel …", each without a
  picture's shimmer, as the Leadership strip's portraits; `/about`'s tiles since #371 and its
  cards since #420, under a Basic Page's header, below; `/ita`'s year cards since Feature 013
  #393, as `/health`'s tiles did,
  with its empty state at once, `public-ita-years.spec.ts` "/ita moves only when motion is allowed:
  …", and a fiscal year's MOIT rows since #394, "a fiscal year's page moves only when motion is
  allowed: …"; `/search`'s result rows since Feature 015 #434, as `/health/reports`' rows,
  `public-search.spec.ts` "with motion allowed each row reveals as it comes into the window, …").
  On `/contact` nothing reveals: its breadcrumb, details card,
  channels and two routes show at once (§9.10; #369; `public-contact.spec.ts` "/contact moves only
  when motion is allowed: …").
- **The motion of a News item's page and of `/pages/{slug}`** (#699). Nothing in the hero but its
  drawings moves, and the text and a Basic Page's related Documents show at once; the headings
  "ภาพเพิ่มเติม" and "ข่าวล่าสุด" and each picture and card under them reveal as a section's do (§9.3, §9.9).
  A Health Content page moves in the same way, with "ความรู้สุขภาพอื่น" and its cards (§9.14; #700), and so
  does an Activity's, with "ภาพกิจกรรม", "กิจกรรมล่าสุด" and the photographs and cards under them; the
  photographs its control opens show at once (§9.2; #701). On a Document's page the foot's heading and rows
  reveal and the rest shows at once (§9.5; #705), and on a Health Service's "บริการที่ให้" with its cards and the
  foot's heading and panel (§9.8; #706).
- **A Post page's header's motion** (§9.1). `/about/organization`'s
  header text rises in as a list's heading does, starting at 0 s, and its breadcrumb, body and related Documents show at once
  (§9.9; Feature 012 #368). On
  `/about` the same header rises in, each of its cards reveals as `/health`'s do and shows whole
  while it holds the keyboard's focus, and its breadcrumb, body and related Documents show at once
  (§9.9; #371; "/about moves only when motion is allowed: …"). A MOIT's header rises in the same
  way, and its breadcrumb, table of contents, cards and neighbour links show at once (§9.11;
  Feature 013 #395; `public-ita.spec.ts` "a MOIT page moves only when motion is allowed: …").
- **A Health Report's and a Service's page's motion.** The header's text rises in in the same way, starting at 0 s, and the card at
  0.25 s (§9.1, §9.6, §9.7; Feature 011 #343, #344).
  The breadcrumb, a Service's guidance and its two sections show at once
  (the two have the same `CardOverField` and `PostHeader`;
  `public-health.spec.ts` and `public-services.spec.ts` read them).
- **The rise, the picture's growth and the title's underline answer the keyboard's focus as they do the
  pointer** on the Homepage's cards and tiles: a card with a drawing, a text card and a Quick Access tile rise 4 px with the `lift` shadow
  (§7.3, §8.4, §8.11), and a News and an Activity keep their place while the picture grows and the title is
  underlined (§7.3; Product Owner, 2026-12-28: #697 comment 8132826995, items 2 and 3). The arrow of a
  card with a drawing moves under the pointer alone (§8.4). An Announcement's row does not move: it
  takes the page's tint and its title is underlined, under the pointer and on the focus (§7.3; #703).
- **Reduced motion and paper.** All of it runs only on a screen under
  `prefers-reduced-motion: no-preference`. With reduced motion preferred, and in print, nothing
  moves: every part shows whole in its place and a loading picture's box is plain
  `surface-soft`.
- **No effect moves layout.** A part changes its opacity, `translate`, `rotate` and `scale`, and a
  loading picture's box its background; none of these moves layout. An effect
  holds a part back only before it runs: once over, the part has its own styles again, so a
  card's hover behaves as without motion. The
  page's height and each section's place are the same with and without motion
  (`public-homepage.spec.ts` "the page moves only when motion is allowed: …").
- **The suites and the screenshots** read the page with reduced motion preferred
  (`playwright.config.ts`, `scripts/capture-screenshots.mjs`), since a reveal holds back what lies
  below the window; a test of motion allows it for its page (CODING_STANDARDS "Tests"; Product
  Owner: the same comment, item 3).

## 9. Post pages: News, Activity and Health Content

Each has Feature 021's look: a News item's page (§9.3; #699), a Health Content page (§9.14; #700) and an
Activity's (§9.2; #701); so has an Announcement's, though it is not a Post page (§9.4; #704). §9.1's header stays on the pages that wait for their ticket.

**More at a page's foot** (spec #692 "New rules" 4; #699; a Post page's by `src/lib/page-foot.ts`): an item's page ends
with others of its kind, in their list's order and without the page's own item, and with no other the
section is left out with its room. A Post page reads one more than it shows, so a full row shows whether
or not its own item is among them; an Announcement's reads them all and picks those of its type (§9.4). A News item's page shows four, "ข่าวล่าสุด", and a Health Content page two,
"ความรู้สุขภาพอื่น" (#700); an Activity's shows four, "กิจกรรมล่าสุด", the most recently held (#701). An Announcement's shows three of its
type, under the type's name, as rows (§9.4; #704), a Document's three of its type and fiscal year (§9.5; #705), and
a Health Service's every other of its first Area (§9.8; #706).

### 9.1 The header on the field

Feature 009 #285 (spec #280 "Post page: the header"; Product Owner, #285 comment 6877659654) gave it to the
Post pages, which have the light hero since #699 to #701. A Health
Report's and a Service's page keep it, though neither is a Post page (§9.6, §9.7), and so
do `/about`, `/about/organization` (§9.9) and a MOIT's page (§9.11), each until its ticket.

- **The field** is the deep green field (`DeepField` with `kind="post"`, the
  `deep-field` utility; §7.8) across the window, with lower corners of radius 32 (24 below `sm`),
  `surface-base` text and the `accent-warm` focus ring. As under a list's heading (§7.8) its glow
  is small, 28 % of its width by 12 rem at the upper right corner from `sm`, and the utility's
  phone glow below; it has no ring and no other decoration, since the ring crossed the summary of
  a post without a picture at 4.35:1 (spec #280 "Measured in the prototype"). It is as high as the
  header: it reaches 40 px under it below `sm` and 48 px from `sm`, and further where a card lies over its
  edge (below).
- **The header** (`PostHeader.astro`), on the field, in the text column, 48 rem wide at most: the
  breadcrumb in white (§7.5), 24 px under the shell's header; 24 px under it a row with a date
  in an `accent-warm` pill with `brand-dark` words at 13 / 20 semibold;
  the title as the page's one H1, H3 below `sm`, H2 from `sm` and H1 from `lg`; the summary at
  body-large with the line breaks staff typed, an unbroken run of characters in it, such as a long
  web address, wrapping anywhere rather than passing the field's edge (#368 comment 7028435491,
  item 2), all 12 px apart and in `surface-base`. A part the page lacks is left out, and so is the row
  with no pill. The page gives the shell no crumbs and shows its breadcrumb here, as a list's heading does.
- **The card over the field's edge** (`CardOverField`; Feature 010 #316; spec #311 decision 15), on
  a Health Report's and a Service's page: the header ends 80 px above the field's lower
  edge below `sm` and 96 px from `sm`, and the card starts 48 px above the edge below `sm` and 56 px from
  `sm`, in the text column, 48 rem wide at most: white, radius 24, the `deep` shadow, 20 px inside. The text
  after it starts 32 px under it, or under the field, below `lg` and 40 px from `lg`. A page with nothing for
  the card has none, and its field ends as without one (Product Owner, #316 comment 6912742335).
- **Text on the page's colour** under it (`TextUnderField`, `/about/organization`) starts 32 px under the
  field below `lg` and 40 px from `lg` (#285 comment 6877659654, item 2). A page without text ends with its
  field, with no empty row or gap after it (#190 comment 6707205912, Empty Post page row B).
- **Motion** (§8.12): with motion allowed the header's text rises in as the page opens, as a
  list's heading does, and a card 0.25 s after it. The breadcrumb and the text show at once.
- **Measured** at `fb11b3e` with `scripts/measure-text-contrast.ts` at the five widths, on the posts that had
  this header then (#287, `docs/evidence/287-news-post-redesign-evidence-round.md`), the lowest reading of
  each text: the breadcrumb's current page 5.34:1 and its links 7.28:1, the H1 6.19:1, the summary
  6.45:1, and `brand-dark` on the date's `accent-warm` pill 7.75:1.
  `scripts/measure-focus-contrast.ts` read the breadcrumb's `accent-warm` ring on the field over a card at 6.61:1 or
  more at `6e429c5` (#316), and its second link's at 6.01:1 at 320 px at `47fc28a` (#318).

### 9.2 An Activity's page

Feature 021 #701 (spec #692 "Activities"; Product Owner, 2026-12-29: #701 comment 8169369954).

- **The hero** (`InnerHero`, §7.9) holds, one under another: the breadcrumb, "เผยแพร่" and the publication
  date in `14`, `text-secondary-on-soft`, the title as the page's one H1 in `page-title-44`, and when and
  where the Activity was held. A part the Activity lacks is left out; one with no Activity date shows none,
  and never its publication's in that place.
  - **When and where** (`HeroFacts`, a `dl`) are "วันที่จัดกิจกรรม" and "สถานที่จัดกิจกรรม", side by side where they
    fit, 28 px apart, else one 12 px under the other, 16 to 24 px under the title. Each stands behind a
    3 px `brand-primary` rule, 14 px in: its name in `14`, `text-secondary-on-soft`, over its value in
    `copy` at 600, `brand-dark`. In the centred hero the row is centred, and its words start at the left; below `sm` the two
    stand one under the other there with their rules on one line, together in the middle (Product Owner,
    2026-12-29: #701 comment 8172815977, item 2).
- **The picture** is a News item's (`HeroPicture`, §9.3): whole in the white card, at the same greatest
  heights, with "เปิดภาพขนาดเต็ม", and it opens in the lightbox alone. `camera` and `heart` stand at the
  card's corners. **Without a picture,** or when its media item was deleted, the hero is centred, with
  `heart` and `camera` at its two upper corners.
- **The story** (`StoryText`) is the summary, whole, with the line breaks staff typed, in `body-large`, in
  one centred column on white, 960 px wide at most, 12 to 28 px under the hero, with 28 to 56 px under it.
  Every Activity states its story in words there, since a One Page's text is an image (grill Q14; `05` §5.1).
  **"ผู้เข้าร่วม"** follows 32 px under it: the name in `14`, `text-secondary`, over what staff wrote, in
  `copy`, with its line breaks; it stands alone where there is no story (comment 8169369954, item 1).
- **"ภาพกิจกรรม"** (`ActivityPhotos`) shows the photo set, the gallery field, on `bg-page` under its heading
  and "N รูป".
  - The photographs are 4:3, radius 18, cropped from the middle or around the focal point (§7.3), three to
    a row from `sm` and two below, 8 px apart, 12 px from `sm` and 16 px from `lg`; below `sm` the rows are
    16 px apart, so that a caption, 6 px under its photograph, reads as that one's (comment 8172815977, item 1). Under the pointer and on
    the keyboard's focus one grows by 4 % inside its frame, where motion is allowed, and under forced
    colours the frame has a 1 px edge. Each has its caption under it, `14` in `text-secondary`, whole (comment
    8169369954, item 2).
  - **A set of more than nine folds.** Its first nine show from `sm`, three whole rows, and its first eight
    below, four rows of two. The rest are in the same list, so they carry on its rows, and show while the
    control in the middle under them is open: a pill 44 px high with a 1 px `border-input` edge that reads
    "ดูรูปทั้งหมด (N รูป)" while closed and "ซ่อนรูป M รูป" while open, M being how many fold at that
    width. A set of nine or fewer is whole at every width, with no control. On paper every set is whole
    (the same comment, item 3).
  - They fold and unfold without JavaScript: a native `<details>` and a `:has()` rule. A browser without
    `:has()` shows every photograph and no control (#148 comment 6649367649).
  - A photograph is a link to its file, which opens it in the lightbox as one of the set, the folded ones
    too (§9.13). It is named by its alt text from the media library, else its caption, else "ภาพที่ N"
    (the same comment). One whose media item was deleted is left out and not counted.
- **"กิจกรรมล่าสุด"** (`LatestAtFoot`) is the page's foot: the four most recently held other Activities as
  small cards (§7.3) on white, with the link "กิจกรรมทั้งหมด", laid out as "ข่าวล่าสุด" (§9.3); a portrait
  picture shows whole, and any other fills its frame.
- **A part the Activity lacks** is left out with its room, and the hero's wave has the colour of the section
  that follows. An Activity alone, with none of them, ends 28 to 56 px under its hero.
- **Motion** (§8.12): the hero's drawings play their round, and the two sections' headings, photographs and
  cards reveal, but for the photographs the control opens; the rest shows at once.
- `tests/browser/public-activities.spec.ts` reads the hero by width and by the picture's shape, the story,
  "กิจกรรมล่าสุด", the motion, the reflow, forced colours, the keyboard and the page without JavaScript;
  `public-activity-photos.spec.ts` the photographs, the fold on both sides of nine and of 640 px, and the
  lightbox. §3.2 has the contrast readings.

### 9.3 A News item's page

Feature 021 #699 (spec #692 "A News item"; Product Owner, 2026-12-28: #699 comment 8145570671).

- **The hero** (`InnerHero`, §7.9) holds, one under another: the breadcrumb, "เผยแพร่" and the publication
  date in `14`, `text-secondary-on-soft`, the title as the page's one H1 in `page-title-44`, the summary, and the
  News' Health Topics as chips, each to Health News narrowed to it. A part the News lacks is left out.
  The News category does not show (the same comment, item 2). Every News states its story in words, at
  least its summary, as a One Page's text is an image (grill Q14; `05` §5.1).
- **The picture** (`HeroPicture`) stands whole in the hero's white card, radius 28 with the `lift` shadow,
  14 px inside it, with corners of radius 16, centred on `surface-soft` where it is the narrower. It is
  never cropped or enlarged: 480 px high at most and 66 % of the window, and a portrait one, higher than
  it is wide, 620 px and 78 %. One whose size EmDash did not record counts as landscape. Beside a
  portrait picture the words start 16 to 44 px under the card's top from `lg`; beside any other the two
  are centred on each other. `megaphone` and `heart` stand at the card's corners (§7.9).
- **"เปิดภาพขนาดเต็ม"** is under the picture at the card's right, clear of the drawing at its lower left
  corner: `copy` at 500, `brand-dark`, underlined, 44 px high. The picture and the words are one link and
  one keyboard stop, to the file as it was uploaded; a press opens the picture in the lightbox, alone
  (§9.13). The card is no link and does not rise.
- **Without a picture,** or when its media item was deleted, the hero is centred, with `heart` and
  `megaphone` at its two upper corners alone, with topics or without, since a summary can reach the lower
  ones (Product Owner, 2026-12-28: #699 comment 8151526250, item 2).
- **The text** (`StoryText`) is one centred column on white, 960 px wide at most, 12 to 28 px under the
  hero, and a heading that opens the body has its own top margin besides (§10, #380), with 28 to 56 px under it: the body (`RichText`), then "แหล่งที่มา" 32 px under it in
  `text-secondary`. The picture does not follow it.
- **"ภาพเพิ่มเติม"** (`MorePictures`) shows the pictures at the end of the body, its image and gallery blocks
  with no text after them, on `bg-page` under their heading and "N รูป" (`src/lib/body-pictures.ts`; the
  same comment, item 1). A picture with text, a table, a video or a line after it stays in the text, and so
  do a picture staff gave a link and those before it (Product Owner, 2026-12-28: #699 comment 8151526250, item 1). A gallery block in the text
  keeps EmDash's own rendering: square thumbnails in the columns the block sets, two at 640 px and below, with no link per photo
  (emdash 1.1.0 `src/components/Gallery.astro`).
  - They go three to a row from `sm` and two below, 12 px apart, 16 px from `md` and 24 px from `wide`. Each
    is as wide as its place, whole and at its own height, radius 14, with its caption under it. They do
    not fold.
  - Each opens in the lightbox, as one set apart from the hero's picture. It is named by its alt text,
    else the library's, else its caption, else "ภาพที่ N". One whose media item was deleted is left out
    and not counted.
  - In EmDash's Edit mode the body stays whole in the text, so the section is not there.
- **"ข่าวล่าสุด"** (`LatestAtFoot`) is the page's foot: the four newest other News as small cards (§7.3) on
  white, their pictures whole, with the link "ข่าวทั้งหมด". Four to a row from `lg`, two from `sm`, rows
  below; fewer than four keep their size, and the free places at the right stay empty.
- **A part the News lacks** is left out with its room, and the hero's wave has the colour of the section
  that follows. A News alone, with none of them, ends 28 to 56 px under its hero.
- **Motion** (§8.12): the hero's drawings play their round, and the two sections' headings, pictures and
  cards reveal; the rest shows at once.
- `tests/browser/public-posts.spec.ts` "a News item's page" reads the hero by width and by the picture's
  shape, the text, "ภาพเพิ่มเติม", the lightbox's set, the motion, the reflow, forced colours, the keyboard
  and the page without JavaScript; `public-news.spec.ts` reads "ข่าวล่าสุด". §3.2 has the contrast readings.

### 9.4 An Announcement's page

Feature 021 #704 (spec #692 "An Announcement's page", "Shared pieces", "New rules" 4; Product Owner, 2026-12-29:
#704 comment 8187103682).

- **The hero** (`InnerHero`, §7.9) holds, one under another: the breadcrumb, a chip for each of the
  Announcement's types to the list narrowed to it (`ChipRow`, 12 px over what follows), by name, the title as the page's one H1 in
  `page-title-44`, its state and its dates. A part the Announcement lacks is left out.
  - **The state** is the date-tile row's pill (`AnnouncementStatePill`, §7.3) in `body-large` at 600, 16 to 24 px
    under the title: "ยังไม่เปิด", "เปิดอยู่" or "ปิดแล้ว", when the Announcement has an open or a close date.
  - **The dates** (`HeroFacts`, laid out as an Activity's when and where, §9.2) are "วันที่ประกาศ", "เปิดรับ" and
    "ปิดรับ", each once and only when it is set (the same comment, item 1). A date keeps one line.
  - **"เผยแพร่"** and the publication date stand over the title, in `14`, `text-secondary-on-soft`, only on an
    Announcement without a "วันที่ประกาศ" (item 2). A draft's preview has none.
- **With files** the hero's card holds "เอกสารที่เกี่ยวข้อง", an H2 in `card-title-large`, and 14 px under it the
  published Documents in the order staff attached them, as file rows (§7.3) 12 px apart. The card is white,
  radius 28 with the `lift` shadow, 16 to 28 px inside, with `document` and `megaphone` at its corners. From
  `lg` the hero's words stand in the middle of its height beside up to three files, and start 16 to 44 px
  under its top beside more (Product Owner, 2026-12-29: #704 comment 8189375787). On a phone it follows the dates, so the closing date is read before the files. Where the card has less room inside it than 12
  times the visitor's text size its heading starts 24 px lower, clear of the drawing.
- **Without a file** the hero is centred, with `megaphone` and `document` at its two upper corners.
- **The text** (`StoryText`, §9.2) is the Announcement's details in the body's typography (`RichText`), in one
  centred column on white.
- **Others of its type** (`AnnouncementsAtFoot`; `src/lib/announcement-types.ts` `othersOfItsType`): the first
  three others that carry its first type, in the list's order, the current ones and then the closed ones,
  as date-tile rows (§7.3) with an H3 as their title, in one white panel. The type's name alone is
  the heading (`SectionTitle`), with "ดูทั้งหมด" to the list narrowed to the type, whose name follows
  the words out of sight. After a text the section stands on `bg-page`; without one it stands on white, and the panel
  has a 1 px `border-default` edge. Without a type, or with no other of it, the section is left out.
- **An Announcement's types** come in the order of their names, whatever order staff picked them in, so the
  first is the one whose name comes first.
- **A page with neither** a text nor others ends 28 to 56 px under its hero.
- **Motion** (§8.12): the hero's drawings play their round, and the foot's heading and panel reveal; the rest
  shows at once.
- `tests/browser/public-announcements.spec.ts` reads the hero by width with files and without, its three states and
  its dates, the file rows on both sides of 640 px, the text's column, the others of its type, the motion, the
  reflow, forced colours, the keyboard and the page without JavaScript;
  `tests/node/public-announcement-types.test.ts` which others show. §3.2 has the contrast readings.

### 9.5 A Document's page

Feature 021 #705 (spec #692 "Documents", "New rules" 4; Product Owner, 2026-12-30: #705 comment 8203073533).

- **The hero** (`InnerHero`, §7.9) always has its card. It holds, one under another: the breadcrumb, the Document's
  type, the title as the page's one H1 in `page-title-44`, its status, the next one, the summary and the facts.
  A part the Document lacks is left out, and no publication date shows.
  - **The type** is a label and no link: `surface-base` with a 1 px `border-default` edge, `15`, 12 px over the
    title (Product Owner, 2026-12-30: #705 comment 8205470466, item 2). Several types stand in it by name with
    commas between.
  - **The status** is "ถูกแทนที่แล้ว" or "หมดอายุแล้ว" in an `accent-warm` pill (`StatePill`) in the size of an
    Announcement's state (§9.4), 16 to 24 px under the title. It and the next one come before the summary, so
    that a visitor reads them first (the same comment, item 1).
  - **The next one,** whatever the status, only while it is published: "เอกสารฉบับถัดไป:" and its title, a link 44 px
    high in `brand-dark` at 600, underlined, in a `surface-base` box, radius 16, 12 px under the status. Its focus
    ring lies inside its 44 px, clear of the words before it.
  - **The facts** (`HeroFacts`, §9.2): "วันที่เอกสาร", "ปีงบประมาณ", "เจ้าของ/แหล่งที่มา", "สถานะเอกสาร" with
    "ฉบับปัจจุบัน" alone, since the pill says the other two (item 2), and "ประเด็นสุขภาพ", each topic an
    underlined link 44 px high to the list narrowed to it, its focus ring inside that height, clear of the label.
- **The card** (`HeroDetailsCard`, as an Announcement's, §9.4, with 32 to 48 px under its last line) holds the H2
  "ไฟล์เอกสาร"; 14 px under it the file's kind in a file row's tile (`FileKind`, §7.3) beside the kind and the
  size; and 16 px under them one button across the card, "ดาวน์โหลดเอกสาร" after a 20 px `download` icon
  (`PillLink`), for the file at EmDash's media URL under the uploaded file's name. The button's name goes on, out
  of sight, with the title, the kind and the size. `document` and `folder` stand at its corners. A superseded or
  expired Document has the same card (#315 comment 6909993217).
- **A file that cannot be served** leaves the H2 over the unavailable notice (`UnavailableNotice`:
  "ไฟล์ไม่พร้อมให้บริการ", "หากต้องการเอกสารนี้ โปรดติดต่อสำนักงาน", "ติดต่อเรา" to `/contact`, 44 px high here).
- **Others of its type and fiscal year** (`DocumentsAtFoot`; `src/lib/document-choice.ts`): the first three others
  that carry its first type and its year, in the list's order, as white file rows (§7.3) with an H3 as their
  title, 12 px apart on `bg-page`, under "<type>อื่น ปีงบประมาณ <year>" (`SectionTitle`) with "ดูทั้งหมด" to the
  list narrowed to both (item 4). Without a type, a year or another of both, the section is left out and the page
  ends 28 to 56 px under its hero.
- **A Document's types** come in the order of their names, so the first is the one whose name comes first, as an
  Announcement's (§9.4).
- **Motion** (§8.12): the hero's drawings play their round, and the foot's heading and rows reveal; the rest
  shows at once.
- `tests/browser/public-documents.spec.ts` reads the hero by width in six states, the card, the notice, the foot,
  the motion, the keyboard, forced colours, the reflow and the page without JavaScript;
  `tests/node/public-document-choice.test.ts` which others show and which fields the list's form has.

### 9.6 A Health Report's page: its report Document first in the card over the field's edge

Feature 011 #343 (spec #338 "The three pages: the header", "The card over the field's edge",
"Motion", decisions 4, 8 and 9). The page takes §9.1's field, header and card (`PostHeader`,
`CardOverField`), though a Health Report is not a Post page, and has its file first in it (`FileBlock`).

- **The header**, as §9.1's: the breadcrumb in white; 24 px under it "วันที่รายงาน" and the report
  date in the `accent-warm` pill (`PostHeader`'s `reportDate`), only when the report has
  a report date, never its publication date; then its Report Type (every type's label, as the
  details row joins them) in the outlined white pill, 13 / 20 semibold, each with its 1 px edge;
  the title as the page's one H1 in its sizes; and the summary at body-large with the line breaks
  staff typed. A pill the report lacks is left out, and so is the row without a pill. The report
  date shows in the details too.
- **The card** over the field's edge, as §9.1's in place and look, holds first the report
  Document's file: `FileTile` (the Document row's light tile, §7.3: 68 px below `sm`, 92 px from `sm`, flat
  `surface-soft`, `file-text` in `brand-primary` and the type in `brand-dark`, decorative; Feature 014 #418), centred on the text beside it, which the Document's title
  makes the taller (as in the prototype); 16 px beside it the H2 "เอกสารรายงาน" at body-large,
  semibold, `brand-dark`, the Document's title under it as a semibold `brand-primary` underlined
  link to `/documents/<slug>`, text-line high, as a Document row's title (24 px a line; Product
  Owner, #343 comment 6975126191), and the file's type and size at small size in `text-secondary`; and
  the download "ดาวน์โหลดเอกสาร" with the type and size (`FileDownloadLink`), linking to the file
  at EmDash's media URL under the uploaded file's name, at the card's right and 52 px high from
  `sm`, across the card 16 px under the tile and the text below `sm`, 44 px high, or, where its words do not
  fit one line, on two lines centred 8 px inside it, the type and size kept whole on one. **A Document that is not
  published, or whose file cannot be served,** shows the H2 and the unavailable notice
  (`UnavailableNotice`: "เอกสารรายงานไม่พร้อมให้บริการ", "หากต้องการเอกสารนี้ โปรดติดต่อสำนักงาน",
  "ติดต่อเรา" to `/contact`), with no tile, no download and no link to the Document. Then, 20 px
  apart, a 1 px `border-default` rule and the details (Report Type, report date, reporting period,
  fiscal year, owner or source), each row only when set. **A report with no details row** has its
  card all the same, holding the file alone, without the rule.
- **Motion** (§8.12): with motion allowed the header's text rises in and the card 0.25 s after it;
  the breadcrumb shows at once.
- `tests/browser/public-health.spec.ts` "a Health Report's page on the field" reads the header's
  parts in order on the field, their pills and colours, the title's sizes on both sides of 640 and
  1,024 px and the summary's line break, a report without a report date (the type's pill alone,
  no date), one without a type and one with neither; the card's place over the edge at 320, 375,
  639, 640 and 1,440 px with nothing past the window at 375 and 320 px; the file block, the
  Document's link, the rule and the details at seven widths; the unavailable notice for an
  unpublished Document and for a file that cannot be served; and the motion. Its top-level report
  test reads the details, the download's address and file name, the breadcrumb and the canonical
  address, and "/health without JavaScript" the page whole without JavaScript.
- **Measured** on the development runtime at `a683d48` (#343), `scripts/measure-text-contrast.ts
  --all-text --fold` at 1,440, 1,024, 768, 375 and 320 px on `main` of
  `/health/reports/demo-report-dengue-q4` (every field), `/health/reports/demo-report-performance-2569`
  (no report date) and two synthetic reports (`scripts/screenshot-fixtures/lists-by-count.ts`,
  `LIST=health-reports`: the report Document unpublished, and its file deleted), the lowest of each
  text: the breadcrumb's links 6.61:1 and its current page 5.34:1 (375 px); "วันที่รายงาน" and the
  date 7.75:1; the type's pill 5.79:1 (375 px); the H1 6.19:1 (375 px) and the summary 6.45:1; the
  tile's "PDF" 10.94:1 on the light tile (#418: `scripts/measure-text-contrast.ts --all-text --fold` at `2d2b027`); the H2 12.21:1, the Document's title 6.45:1, the type and size 4.97:1 and
  the download's words 6.45:1; the details' terms 4.97:1 and values 16.54:1; the notice's
  "เอกสารรายงานไม่พร้อมให้บริการ" 10.94:1, its line 5.07:1 and "ติดต่อเรา" 5.78:1.

### 9.7 A Service's page: its details in the card over the field's edge, then its guidance

Feature 011 #344 (spec #338 "The three pages: the header", "The card over the field's edge",
"Motion", decisions 3, 8 and 10; Product Owner, #344 comment 6979384685). The page takes §9.1's
field, header and card (`PostHeader`, `CardOverField`), though a Service is not a Post page.

- **The header**, as §9.1's: the breadcrumb in white; 24 px under it each Service Category in its
  own outlined white pill, as text, in the order the card's "หมวดบริการ" row lists them (item 2),
  13 / 20 semibold with its 1 px edge, the next pill 8 px beside it or 8 px under it where the row
  wraps; the title as the page's one H1 in its sizes; and the summary at body-large with the line
  breaks staff typed. No icon of the Service shows in the header. A Service without a category has
  no row of pills.
- **The card** over the field's edge, as §9.1's in place and look, holds the Service's details
  (ผู้ให้บริการ, หน่วยงานผู้ให้บริการ, หมวดบริการ with each category linking to the catalog filtered
  by it), each row only when set, then 20 px under them the external link "ไปยังเว็บไซต์ของบริการ"
  (the `brand-primary` pill, 44 px high, marked as leaving the site) and its note
  "ลิงก์นี้พาออกจากเว็บไซต์ของสำนักงานไปยัง {host}". **A Service with neither** details
  nor an external link has no card, and its field reaches 40 px under the header below `sm` and
  48 px from `sm`, as §9.1's.
- **The text**, on the page's colour in the text column, starts 32 px under the card, or under the
  field, below `lg` and 40 px from `lg`, each part 32 px apart: the guidance in its order
  (channels, eligibility, steps, documents to prepare, contact and location, duration, fees,
  notes), each section only when it holds something, under its H2 in `text-h3` `brand-dark`,
  without an icon (`DetailSection`); then "เอกสารที่เกี่ยวข้อง" (`RelatedDocuments`; Feature 010 #316): Feature 008's section heading (§7.8) with the
  gradient `folder-open` tile, the label "เอกสารเผยแพร่" and the H2 in `section-title`, then 24 px under it below `sm` and 28 px
  from `sm` the Document rows with their downloads (§7.3), titles H3, in the order staff attached them, 14 px
  apart; then "หน่วยบริการสุขภาพที่ให้บริการนี้" under the
  section heading of Feature 008 (§7.8) on the page's colour (the gradient tile with the 24 px `hospital`,
  the label "หน่วยบริการ" in `brand-primary` and the H2 in `section-title`), its rows 24 px under
  it below `sm` and 28 px from `sm`, 14 px apart: the Health Service row (§7.3), its
  name an H3, with "เปิดแผนที่" at the row's right from `lg` in the text column, under the text from
  `sm` and across the row below `sm`. The Health Services follow by name: the relation
  is linked from the Health Service's side, so the Service's side has no order staff set
  (item 1).
- **Motion** (§8.12): with motion allowed the header's text rises in and the card 0.25 s after it;
  the breadcrumb, the guidance and both sections show at once, their rows without a reveal.
- `tests/browser/public-services.spec.ts` "a Service's page on the field" reads the header's parts
  in order on the field, the pills' look and order, the title's sizes on both sides of 640 and
  1,024 px, the summary's line break, the header without an icon and a Service without a
  category; the card's place over the edge at 320, 375, 639, 640 and 1,440 px with the details
  and the link, the details alone and the link alone, nothing past the window at 375 and 320 px,
  the link 20 px under the details, and a Service with neither; the text's spaces, the guidance's
  H2s and the two sections' headings and rows at seven widths; a row's map by width; and the
  motion. Its top-level tests read the details for each ownership type, the guidance's order, the
  external link and the two sections' rows with their downloads and maps, and "a Service's page
  without JavaScript" the page whole without JavaScript.
- **Measured** on the development runtime at `e5ea613` (#344), `scripts/measure-text-contrast.ts
  --all-text --fold` at 1,440, 1,024, 768, 375 and 320 px on `main` of
  `/services/demo-service-flu-vaccine` (three offering Health Services),
  `/services/demo-service-complaint` (every guidance field and a related Document),
  `/services/demo-service-health-rights` (the external link) and two synthetic Services
  (`scripts/screenshot-fixtures/service-page.ts`: two categories with a closed and an inactive
  Health Service, and one without a card), the lowest of each text: the breadcrumb's links 8.49:1
  and its current page 5.55:1 (320 px); a category's pill 6.53:1 (320 px); the H1 5.86:1 (375 px)
  and the summary 6.45:1; the card's terms 4.97:1 and values 16.54:1, the category links 6.45:1,
  "ไปยังเว็บไซต์ของบริการ" 6.45:1 and its note 4.97:1; the guidance's H2s 10.22:1, its text
  15.61:1 and a channel's link 6.09:1; the labels "เอกสารเผยแพร่" and "หน่วยบริการ" 6.09:1 and
  their H2s 15.47:1; a Document row's "PDF" 10.94:1 on the light tile (#418: `scripts/measure-text-contrast.ts --all-text --fold` at `2d2b027`), facts and summary 4.97:1, title 16.54:1
  and download 6.45:1; a Health Service row's facts, official name and address 4.97:1, name 16.54:1,
  "เปิดแผนที่" 6.45:1, and "ปิดให้บริการชั่วคราว" and "ไม่เปิดให้บริการแล้ว" 7.75:1.

### 9.8 A Health Service's page

Feature 021 #706 (spec #692 "Health Services"; Product Owner, 2026-12-30: #706 comment 8207951842). It opens on
the light hero (§7.9), with `station` and `heart` as its drawings.

- **The hero:** the breadcrumb, under three ancestors (§7.5); its types in a white label (`HeroLabel`, as a
  Document's, §9.5), one label for all of them and no link, 12 px over the shown name, the H1, in
  `page-title-44`; then, each only when it is set:
  - **"ปิดให้บริการชั่วคราว" or "ไม่เปิดให้บริการแล้ว"** in an `accent-warm` pill, 16 to 24 px under the name, the one
    place on the page that says so (item 2);
  - **the official name,** when the shown one differs, where another page has its summary;
  - **the facts** (`HeroFacts`, §9.2): "รหัสหน่วยบริการ", "สังกัด", "สถานะการให้บริการ" with "เปิดให้บริการ" alone, and
    "พื้นที่รับผิดชอบ", each Area an underlined link 44 px high to the directory narrowed to it. Below `lg` they stand under the card, 52 to
    65 px from it, so a phone shows the place, the hours and the contact first (Product Owner, 2026-12-30: #706
    comment 8209719427, item 1). A page has one order, which the keyboard follows, so the card comes before them
    from `lg` too, where it stands at their right (the same day: comment 8210829819).
- **The card** (`HeroDetailsCard`, as a Document's, §9.5) holds the H2 "ที่ตั้งและการติดต่อ" and, 14 px under it and
  12 px apart, each only when it is set, "ที่ตั้ง", "เวลาทำการ" and "ช่องทางติดต่อ" in `14`,
  `text-secondary-on-soft`, over their words in `copy` with the line breaks staff typed. "เปิดแผนที่" stands 6 px under the
  address, clear of it with its focus ring, or alone without one, as underlined text, as in a directory row (§7.3;
  item 1). The card has 40 to 64 px under its last line, clear of the drawing at that corner. With none of the
  three there is no card and the hero is centred.
- **"บริการที่ให้"** on `surface-base`, under a section heading (§8) with "บริการทั้งหมด" to `/services`: the published
  Services it offers as cards with a drawing (§8.4), an H3 their name, in the order staff linked them, two to a
  row from `sm` and three from `lg`, a card alone no wider than one of three.
- **"หน่วยบริการอื่นใน<Area>"** (`HealthServicesAtFoot`; `src/lib/health-service-directory.ts`) on `bg-page`, with
  "หน่วยบริการทั้งหมด" to the whole directory (item 3): every other one that has its first Area, in the directory's
  order, as directory rows (§7.3) with an H3 as their name. Without an Area, or alone in it, the section is left
  out, and a page without Services too ends 28 to 56 px under its hero.
- **Its types and its Areas** come in the order of their names, so the first Area is the one whose name comes
  first, as a Document's type (§9.5).
- **Motion** (§8.12): the hero's drawings play their round, and "บริการที่ให้" with its cards and the foot's heading
  and panel reveal; the rest shows at once.
- `tests/browser/public-health-services.spec.ts` reads the hero by width in seven states, the card, the Services,
  the foot, the motion, the keyboard, forced colours, the reflow and the page without JavaScript;
  `tests/node/public-directory.test.ts` which others show.

### 9.9 A Basic Page, and the two of the About section

**`/pages/{slug}`** (Feature 021 #699; spec #692 "Basic Pages"):

- **The hero** (`InnerHero`, §7.9) is centred and has no card: the breadcrumb (หน้าแรก and the title), the
  title as the page's one H1 in `page-title`, and the summary. From `lg` a drawing stands at each upper
  corner: `shield` and `document` on `/pages/privacy`, `care` and `people` on any other.
- **The text** is a News item's column (`StoryText`, §9.3): the body, then "เอกสารที่เกี่ยวข้อง" 48 px under
  it, or where the body would start: the name alone as its heading (`SectionTitle`) over file rows (§7.3) on
  `bg-page`, 12 px apart, titles H3 (#705).
- **A page with its title alone** ends 28 to 56 px under its hero.
- **Motion** (§8.12): the drawings play their round, and nothing else moves.
- `tests/browser/public-about.spec.ts` "a Basic Page" reads the hero, the text and the related Documents
  by width, the reflow, a draft's preview, the motion and the page without JavaScript.

**`/about/organization`** (Feature 012 #368; spec #365 "A Basic Page", decisions 2, 3 and 9, "Motion";
`BasicPageContent`) keeps the look of Feature 012 until its ticket, #712; `/about` takes the same header, on
a list's field before its tiles, with the same body and related Documents after them (#371;
`BasicPageText`; "`/about`" below).

- **The field** is §9.1's (`DeepField kind="post"` in `TextUnderField`): the small glow and no ring, as high as the header plus 40 px below `sm` and 48 px from
  `sm`.
- **On it,** the Post page's header (`PostHeader`, §9.1), 48 rem wide at most: the breadcrumb in
  white (หน้าแรก, เกี่ยวกับเรา and the title), then
  24 px under it the page's title as its one H1 in the header's sizes (H3 below `sm`, H2 from
  `sm`, H1 from `lg`), and the summary at body-large with the line breaks staff typed, a long web
  address in it wrapping anywhere (§9.1). There is no
  row of pills, no icon tile and no frame; a page without a summary has no lead.
- **The body** follows on the page's colour in the 48 rem text column, 32 px under the field
  below `lg` and 40 px from `lg`, in the body's typography (`RichText`).
- **"เอกสารที่เกี่ยวข้อง"** follows 48 px under the body, or where the body would start, in the
  same column: a Service's section (§9.7), Feature 008's section heading (§7.8) with the gradient
  `folder-open` tile, the label "เอกสารเผยแพร่" and the H2, which wait for #712 (Product Owner, 2026-12-30:
  #705 comment 8203073533, item 3), then white file rows (§7.3), titles H3, 12 px apart (#705).
- **The page's end:** the page's own 64 px, 80 px from `lg`, before the footer. A page with neither
  body nor related Documents ends with its field and that room, with no empty row (spec #365
  decision 9).
- **Motion** (§8.12): with motion allowed the header's title and summary rise in as the page opens;
  the breadcrumb, the body and the related Documents show at once.
- The 404 of a missing Basic Page and of an unpublished `organization`, the 301 of `/pages/about`
  and `/pages/organization` with the query string, the signed preview link and its `noindex`, the
  canonical address and the head's title are unchanged.
- **Measured** on the development runtime at `b020cc4` (#368), `scripts/measure-text-contrast.ts
  --all-text --fold` at 1,440, 1,024, 768, 375 and 320 px on `/pages/privacy`,
  `/about/organization` and the `page-related` case of
  `scripts/screenshot-fixtures/about-contact-cases.ts` (a summary, a body and two related
  Documents, one superseded), when `/pages/{slug}` had this look too, the lowest of each text: the breadcrumb's links 9.09:1 and its
  current page 5.27:1 (320 px); the H1 5.34:1 (`/pages/privacy`, 375 px) and the summary 6.19:1;
  the body's headings 11.52:1 and text 15.61:1; the label "เอกสารเผยแพร่" 6.09:1 and the H2
  15.47:1. The file rows since #705 (at `4ff1788`, on `/about`'s): the facts 5.92:1, a title 12.21:1, the kind on its tile 10.94:1 and
  "ดาวน์โหลด" 12.21:1.

**`/about`** (Feature 012 #371; spec #365 "`/about`", decisions 2, 3, 8 and 10, "Motion"; P1 A):

- **The field** is a list's (`DeepField kind="list"`, §7.8): the small glow, and the large ring
  from `lg`. Its content ends 96 px above its lower edge below `sm` and 128 px from `sm`, as a
  list heading's.
- **On it,** a Basic Page's header (`PostHeader`, as above), 48 rem wide at most: the breadcrumb
  in white, ending at the section, หน้าแรก then เกี่ยวกับเรา, whatever the page's title; the `about`
  Basic Page's title as the H1 and its summary; without a published `about` page the H1
  "เกี่ยวกับเรา" and no lead. The shell shows no breadcrumb of its own above it.
- **Over its edge** (`ListBody`), starting 64 px above it below `sm` and 88 px from `sm`, the six
  sub-pages as the Service catalog's cards (`HomeServiceCard` with a destination, §7.3;
  Feature 014 #420): each name an H2, with its page's heading icon, `network` for
  โครงสร้างองค์กร, and from `sm` its page's lead, for โครงสร้างองค์กร the published `organization`
  page's summary and none without it; one to a row below `sm`, two from `sm` and three from `lg`,
  12 px apart below `sm` and 20 px from `sm`, below 640 px a short row with no summary, each focus
  ring inside its card's edge.
- **48 px under the cards** the body in the 48 rem column, then 48 px under it "เอกสารที่เกี่ยวข้อง"
  (`BasicPageText`, as above); a part the page lacks is left out with its room, and without the
  page the cards are the last part. A body that opens with a heading starts 32 px lower, its
  heading's own margin, as on every Basic Page (#380). Then the page's own 64 px, 80 px from `lg`.
- **Motion** (§8.12): the header's title and summary rise in as the page opens; each card reveals
  as it comes into the window and shows whole while it holds the keyboard's focus; the breadcrumb,
  the body and the related Documents show at once.
- The canonical address, the head's title and description, the signed preview of the `about` page
  through `/pages/about` and its `noindex` are unchanged.
- `tests/browser/public-about.spec.ts` "/about on the field" reads the cards in order with their
  addresses, H2s, icons and summaries, without the `organization` page and with it, their rows,
  gaps and parts at 320, 375, 639, 640, 768, 1,023, 1,024 and 1,440 px, the field's look, where the
  header ends and the cards start against the field's edge, their focus rings and the keyboard's
  order (`readDestinationCards`), and each card under the pointer and under focus
  (`expectDestinationCardsUnderPointer`, Feature 014 #420); the header with and without the page and
  the preview; the body and the
  related Documents after the cards at six widths; the motion; and the page without JavaScript.
- **Measured** on the development runtime at `36e0770` (#371), `scripts/measure-text-contrast.ts
  --all-text --fold` on `main` at 1,440, 1,024, 768, 375 and 320 px, on `/about` (the demo
  dataset's `about` page) and the `about-no-page` case of
  `scripts/screenshot-fixtures/about-contact-cases.ts`, the lowest of each text: the breadcrumb's
  links 10.27:1 and its current page 8.96:1 (320 px); the H1 5.86:1 (320 px), and "เกี่ยวกับเรา"
  8.36:1 without the page; the summary 4.85:1 (1,024 px, where the large ring runs behind it; the
  prototype read 4.92:1); the tiles' labels 16.54:1, and since Feature 014 #420 (at `2b70970`, on
  the demo dataset and the `no-organization` case) the cards' names 16.54:1 and their summaries
  5.07:1 (1,024 px, over the corner circle), ผู้บริหาร's and ผลการดำเนินงาน's 5.66:1; the body's
  headings 11.52:1 and text 15.61:1;
  "เอกสารเผยแพร่" 6.09:1, and since #705 (at `4ff1788`) a file row's facts 5.92:1, its title 12.21:1, the kind on its tile 10.94:1 and
  "ดาวน์โหลด" 12.21:1.
  `scripts/measure-focus-contrast.ts` on the tiles of the first row, which meet the field, and of
  the second: beside the ring, with focus, no pixel under 3:1 at any of the five widths, where the
  ring alone over the field reads 1.00:1. On the cards since #420 (at `2b70970`, the first card
  and the fourth): the ring lies on the card, 5.78:1 or more under it at every width; beside it
  the fourth card's neighbours read 4.35:1 or more, and the first card's, over the field's edge, 1
  to 2 % under 3:1 at its rounded corners (§10).

### 9.10 The Contact page: Office Contact's card over the field's edge, the channels and the routes

Feature 012 #369 (spec #365 "`/contact`", decisions 4, 8, 9 and 13, "Motion"; P4 A). The page
takes a list's field and heading (§7.8), though it lists nothing.

- **The heading** on the field, as §7.8's: the breadcrumb in white under หน้าแรก, the label
  "ติดต่อ", the H1 "ติดต่อเรา" with the `headset` tile,
  and the lead.
- **The details card** (`OfficeContactDetails`) over the field's edge, starting 64 px above it
  below `sm` and 88 px from `sm`, as a list's block (`ListBody`), at the column's start and 64 rem
  wide at most: white, the `deep` shadow, radius 24, 20 px inside and 32 px from `sm`. Its rows
  run in one column below `sm` and two from `sm`, ที่ตั้ง and โทรศัพท์ in the first row, อีเมล and
  เวลาทำการ in the second, 24 px apart and 40 px across. A row has a 44 px `surface-soft` tile,
  radius 14, with the 20 px icon in `brand-primary` (`map-pin`, `phone`, `mail`, `clock`),
  decorative, then 16 px from it the term at label size in `text-secondary` and 2 px under it the
  value, as the prototype has them (the spec gives neither gap). The address keeps the line
  breaks staff typed, with "เปิดแผนที่" 12 px under it, the outlined pill (§7.3). The telephone
  number is at H3 size and semibold: while it is one number a link in `brand-primary`, underlined
  and 44 px high, and otherwise plain text in `text-primary` without the underline, so it does not
  read as a link (Product Owner, 2026-11-20: #369 comment 7034812318, item 2). The email is a
  link while it is one address, and the opening hours keep their line breaks. Each row shows only
  while its detail is set (`officeContactShown`, `src/lib/office-contact-settings.ts`, for the
  card as a whole). **With no detail set** there is no card, nothing lies over the field's edge,
  and the field ends under the lead (§7.8).
- **"ช่องทางทางการ"** follows 48 px under the card, or 32 px under the field below `lg` and 40 px
  from `lg` when there is no card: Feature 008's section heading (§7.8; the gradient tile with the
  24 px `share-2`, the label "ติดต่อ" in `brand-primary`, the H2 in `section-title`), then 24 px
  under it, 28 px from `sm`, the channels as pills: white, a 1.5 px `border-default` edge, the
  network's name at body size, semibold, in `brand-primary`, and the 16 px `arrow-up-right`;
  `brand-primary` with white words under the pointer; 44 px high and 20 px across inside, 10 px
  apart, wrapping. Each opens in a new tab and says for assistive technology alone that it leaves
  the site and opens a new tab (`ContentLink`'s `compact`; Product Owner, #62 comment
  6516956505), so "(เว็บไซต์ภายนอก)" leaves the visible text. No section
  without a channel.
- **The two routes** 48 px under the channels, or under the card, or under the field as the
  channels would be: white cards with the `card` shadow and radius 24, side by side from `sm` and
  stacked below, 16 px apart and 20 px from `sm`, 24 px inside and 28 px from `sm`, their parts
  16 px apart, as the prototype has them. Each holds a 52 px gradient tile with its 24 px icon
  (`message-square`, `hospital`), decorative; its H2 at H3 size, "ร้องเรียนและเสนอแนะ" and
  "ติดต่อหน่วยบริการสุขภาพ"; today's sentence in `text-secondary`; and today's button
  (`ActionLink` with `arrow`), semibold with a 16 px `arrow-right` as the prototype draws it
  (Product Owner, 2026-11-20: #369 comment 7034812318, item 1), 44 px high: "แจ้งเรื่องออนไลน์"
  filled to the Feedback page (§9.12), "ดูหน่วยบริการสุขภาพที่เกี่ยวข้อง" outlined to the Health
  Service Directory. The first card's sentence is "ส่งเรื่องร้องเรียน ชมเชย หรือเสนอแนะถึงสำนักงาน
  ทางออนไลน์ ได้เลขอ้างอิงไว้ติดตาม" (#512 comment 7557355131, item 1); the page lives in
  `src/pages/contact/index.astro`. A label that wraps, as the second does in the narrow card at 320 and 640 px, keeps
  its lines centred 8 px inside the pill, as a download's (§7.3).
- No map is embedded, as before (approved Q3 of Feature 003).
- **Motion** (§8.12): the heading's block and its lead rise in as the page opens; the breadcrumb,
  the card, the channels and the routes show at once.
- The H1, the lead, the terms, the H2s, the sentences, the buttons' words, the head's title and the
  breadcrumb are unchanged; the label "ติดต่อ" is new, on the field and over "ช่องทางทางการ".
- `tests/browser/public-contact.spec.ts` reads the heading at the five widths and on both sides of
  640 and 1,024 px (`testHeadingOnField`); the card's place over the edge, width, look, rows and
  gaps at 320, 639, 640, 1,023, 1,024 and 1,440 px and its links' focus rings; each row's tile,
  term and value, the telephone and the email as links and as plain text, each row with and
  without its detail, and no card with nothing set, the field then ending under the lead; the
  channels' heading, pills, places, names and new tabs, and no section without a channel; the two
  routes' places, look, headings, sentences and buttons, each button's words 8 px inside its pill,
  its lines centred, at the six widths; the motion; and the page without
  JavaScript. `tests/node/public-contact.test.ts` holds `officeContactShown`.
- **Measured** on the development runtime at `cd80cb9` (#369), `scripts/measure-text-contrast.ts
  --all-text --fold` on `main` at 1,440, 1,024, 768, 375 and 320 px, on `/contact` (the demo
  dataset's full Office Contact and three channels) and the `contact-empty` case of
  `scripts/screenshot-fixtures/about-contact-cases.ts` (nothing set, no channel), the lowest of
  each text: the breadcrumb's link 10.55:1 and its current page 9.46:1 (320 px, empty); the label
  "ติดต่อ" on the field 8.71:1 and the H1 7.81:1 (320 px, empty); the lead 6.45:1 (768 px and
  below); the card's terms 4.97:1, its address and opening hours 16.54:1, "เปิดแผนที่", the
  telephone and the email 6.45:1; the label "ติดต่อ" over "ช่องทางทางการ" 5.81:1 and the H2
  15.47:1; the pills 6.45:1; the routes' H2s 15.93:1, their sentences 4.97:1 and both buttons
  6.45:1.

### 9.11 A MOIT's page: the Post page's header on the field, the body over its edge

Feature 013 #395 and #396 (spec #392 "A MOIT's page: the header", "A MOIT's page: the body over
the field's edge", decisions 3, 8 and 13, "Motion"; prototypes P4 and P3 B; #396 comment
7080124411). A MOIT's page (`MoitPage`, §8.3) takes the Post page's header, though a MOIT is not a
Post page, and lays its body over the field's edge as a list does (§7.8).

- **The field** is §9.1's (`DeepField kind="post"`): the small glow and no ring.
  While the MOIT has a Requirement or Evidence, the header ends 96 px above the field's lower edge
  below `sm` and 128 px from `sm`, and the body starts 64 px above that edge below `sm` and 88 px
  from `sm` (`ListBody`). A MOIT whose Requirements hold no Evidence lies over the edge too
  (Product Owner, #396 comment 7080124411, item 1). A MOIT without any block has nothing over the
  edge: the field ends 40 px under the header below `sm` and 48 px from `sm`, as §9.1's,
  and the neighbour links follow 32 px under the field below `lg` and 40 px
  from `lg`.
- **On it,** the Post page's header (`PostHeader`, §9.1), 48 rem wide at most: the breadcrumb in
  white (หน้าแรก › ITA › ปีงบประมาณ YYYY › MOIT n, the year's crumb only while the year has its
  page, §8.3); 24 px under it the fiscal year's title, "ITA ปีงบประมาณ พ.ศ. YYYY", in the outlined
  pill (13 / 20 semibold, a 1 px edge), as a Health Report's type is on its page; the H1, "MOIT n" in
  `accent-warm` (`PostHeader`'s `titlePrefix`) and the title in `surface-base`, at H3 size below `sm` and
  H2 size from `sm`, with no larger size from `lg` (`largest="h2"`), since a title of the length
  the office has published ran to six lines at H1 size (spec #392 decision 13); the summary at
  body-large when the MOIT has one; and the counts line at body size, "หลักฐาน n รายการ ใน m ข้อ"
  (without "ใน m ข้อ" for a MOIT without a Requirement), " · ไฟล์ที่ไม่พร้อมให้บริการ k" when a file
  cannot be served, and " · ปรับปรุงล่าสุด" with the date when staff set it. The parts under the
  breadcrumb are 12 px apart, and each wraps where the column ends. There is no icon tile and no
  frame.
- **The body** (#396). Below `lg` the table of contents' panel comes first, then the cards, 20 px
  apart; from `lg` two columns 32 px apart, the panel 19 rem wide at the left and the cards in the
  rest. The panel stays in view 1.5 rem under the site's header as the page scrolls, and scrolls
  on its own when it is taller than the window.
  - **The table of contents' panel:** white, the `deep` shadow, radius 24, 12 px of padding and
    16 px from `sm`. It opens with "สารบัญ" at label size, semibold, in `brand-primary`, after a
    20 px `list-checks`, decorative. Below `lg` its links are a row that scrolls sideways, 8 px
    apart: each a 44 px box with a 1 px `border-default` edge and radius 14, `brand-primary` under
    the pointer, holding the Requirement's number in a `surface-soft` pill in `brand-primary`,
    semibold, and its count in `text-secondary`; the title names the link for assistive
    technology alone. From `lg` they are a column 4 px apart, each without an edge, with the
    number, the title on two lines at most and the count, on `surface-soft` under the pointer. A
    Requirement without a number shows "–". A link's focus ring stays inside the white panel.
  - **A Requirement card** (`RequirementCard`): a native disclosure, open at first, at its
    `#requirement-n` address; white, the `card` shadow, radius 24, the cards 16 px apart. Its head
    has 16 px of padding and 20 px from `sm`, its parts 14 px apart: the number on the 40 px soft
    tile (`SoftTile`: `surface-soft`, radius 14) at body size, semibold, in `brand-primary`, hidden
    from assistive technology and left out for a Requirement without a number; the title as an H2
    at body-large, semibold, in `text-primary`, whose words still open with the number and a full
    stop for assistive technology; "n รายการ" at small size in `brand-dark` on a `surface-soft`
    pill; the 16 px `chevron-down` in `brand-primary`, turned while the card is open. From `sm`
    the four lie in one line, centred on each other. Below `sm` the tile, the title and the
    chevron share the first line, the count's pill 8 px under that line at the title's left edge,
    the tile at the line's top and the chevron 12 px down, centred on the tile, or without a tile
    on the title's first line (#396 comment 7080124411, item 2). A title on one line is centred on
    the tile, so its pill lies 8 px under the tile, as in P3 B (Product Owner, #396 review). The head's focus ring has the lists'
    white band (`focus-ring-banded`, §7.8), which stays under the pointer, and follows the card's
    radius.
  - **A card's body,** while it holds Evidence or a sub-Requirement: a 1 px `border-default` rule
    under the head, then 16 px of padding and 20 px from `sm` around the Requirement's own pills
    and each sub-Requirement's section, headed by an H3, semibold, in `text-primary`, 20 px apart.
    The Evidence pills keep their look (§8.3).
  - **Evidence before the first Requirement** lies in a white card with radius 24, 20 px of
    padding and 24 px from `sm`: first in the cards' column with the `card` shadow when
    Requirements follow, and alone over the field's edge with the `deep` shadow when the MOIT has
    no Requirement, which then has no table of contents.
  - **The neighbour links** (`MoitNeighbours`) follow 24 px under the body: two white cards with
    the `card` shadow, radius 24 and their `chevron-left` and `chevron-right`, side by side from
    `sm`, each with a 1 px `brand-primary` edge under the pointer. The page's own 64 px, 80 px from
    `lg`, come before the footer.
- **Motion** (§8.12): with motion allowed the header's pill, H1, summary and counts line rise in as
  the page opens; the breadcrumb and the body show at once, so a card the table of contents leads
  to is whole when the page arrives at it.
- A draft's signed preview shows the same header with `noindex`; a draft, unpublished, trashed or
  unknown MOIT answers the site 404; the head's title, description, canonical address and OG tags
  are unchanged.
- `tests/browser/public-ita.spec.ts` "the page on the field" reads the header at 320, 375 and
  1,440 px, the H1's sizes, the room the header leaves and the body over the edge at 320, 375,
  639, 640, 768, 1,023, 1,024 and 1,440 px, a MOIT whose Requirements hold no Evidence, the panel
  and its links by width, the panel in view as the page scrolls, a focused link shown whole, a
  card's head and body by width, a Requirement without a number, a title of 238 characters at
  320 px, the Evidence before the first Requirement in both places, a MOIT without a summary,
  without a date, with a file that cannot be served, without a Requirement and without Evidence,
  the motion, and the page without JavaScript; "the table of contents leads to each card …" reads
  the links at 320 and 1,440 px and the collapse with the keyboard; "accessibility and reflow"
  holds a MOIT of 37 Requirements. `public-ita-years.spec.ts` reads the breadcrumb on the field
  on the three ITA pages, the neighbour links under the body, a MOIT's page without Evidence or
  neighbours that ends with its field, and a MOIT's page with a title of 175 characters at 375 and
  320 px.
- **Measured** on the development runtime at `4405549` (#395), `scripts/measure-text-contrast.ts
  --all-text --fold` on the field at 1,440, 1,024, 768, 375 and 320 px, on the demo dataset's two
  MOITs and on the `moit-published-sizes` (a title of 175 characters) and `moit-no-summary` cases
  of `scripts/screenshot-fixtures/ita-cases.ts`, the lowest of each text: the breadcrumb's links
  8.48:1 and its current page 6.35:1; the fiscal year in its pill 8.26:1; "MOIT n" in the H1
  5.46:1 and the H1's title 6.02:1 (`moit-no-summary`, 320 and 375 px); the summary and the
  counts line 6.45:1. The script named no text as not read. Read again at `ed0d0bb` (#397), with
  the body over the field's edge, on `main` of the same four pages, each of these texts reads the
  same or higher: the breadcrumb's links 8.71:1 and its current page 6.52:1; the fiscal year in
  its pill 8.49:1; "MOIT n" in the H1 5.61:1 and the H1's title 6.27:1; the summary and the counts
  line 6.45:1. `moit-no-requirement`, `moit-no-evidence` and `moit-no-year-page` read no lower,
  but for the current page's 6.44:1 on `moit-no-evidence`
  (`docs/evidence/397-ita-pages-evidence-round.md`).
- **Measured** on the development runtime at `fce6996` (#396), `--all-text --fold` on the table of
  contents' panel, the first Requirement card and the neighbour links of the demo dataset's two
  MOITs and of `moit-published-sizes` (37 Requirements), and on the Evidence card and the
  neighbour links of `moit-no-requirement`, at the same five widths, the lowest of each text:
  "สารบัญ" 6.45:1; a Requirement's number in the table of contents and on its tile 5.78:1; its
  count, in the table of contents and on the card's pill, 4.97:1; a card's title 12.21:1 or more;
  the Evidence pills as before (a label 10.94:1, a file's type and size or a host 5.07:1,
  "ข้อมูลปัจจุบัน" 7.75:1); "ตัวชี้วัดก่อนหน้า" and "ตัวชี้วัดถัดไป" 4.63:1 (the demo's MOIT 2 at 1,440
  and 1,024 px, as in the prototype) and 4.97:1 elsewhere. The script named no text as not read.
  `scripts/measure-focus-contrast.ts` on the demo's two MOITs: the first table-of-contents link's
  ring lies on the white panel, 6.45:1 under it and 5.73:1 or more beside it at every width; the
  first card's head's ring meets the field at 1,024 and 1,440 px, 1.00:1 under it on the field's
  side, and 4.89:1 or more beside it with its white band, and below that 4.54:1 or more under it
  and 4.93:1 or more beside it.

### 9.12 The Feedback page: the form in a card over the field's edge, and its three answers

Feature 018 #513 (spec #512 "The page as built from variant A"; prototype variant A "การ์ดฟอร์มเหนือ
ขอบ", P1 to P3; Product Owner, #512 comment 7557355131 and #513 comment 7557846433). The page,
`/contact/feedback`, takes `/contact`'s field and heading (§7.8, §9.10) and holds the site's one
form with several fields; its pattern below is the one a later form follows.

- **The heading** on the field, as `/contact`'s: the breadcrumb หน้าแรก › ติดต่อเรา › ร้องเรียน
  ชมเชย และเสนอแนะ, the label "ติดต่อ", the H1 "ร้องเรียน ชมเชย และเสนอแนะ" with the `accent-warm`
  tile and the 24 px `message-square`, the lead, and 16 px under the lead the handling sentence
  "สำนักงานตรวจสอบเรื่องทุกวันทำการ และรับเรื่องเพื่อประสานแก้ไขภายใน 1 วันทำการ" (the office's
  complaint manual, section 10; a no-break space keeps "1 วันทำการ" on one line, #513 comment
  7568283528, item 2) in a pill of `hero-chip` (`surface-base` at 12 %) with a 16 px
  `clock`, at label size, semibold and white; its words wrap inside it at 375 and 320 px
  (`ListHeading`'s `under-lead` slot). The sent state has no pill on the field.
- **The card** (`FeedbackForm`) lies over the field's edge as `/contact`'s details card does: 64 px
  above it below `sm` and 88 px from `sm`, at the column's start, 48 rem wide at most, white with
  the `deep` shadow, radius 24, 20 px inside and 32 px from `sm`. Its parts lie 32 px apart: the
  type picker; the corruption note; the details; a `divider` rule, then 32 px under it the H2
  "ข้อมูลติดต่อกลับ" at H3 size with the three optional fields; a second rule, then 24 px under it
  the privacy notice and the button, as the prototype has them.
- **Radio tiles** (the type picker): a fieldset whose legend, "ประเภทเรื่อง", carries the required
  mark; four tiles, one column below `sm` and two from `sm`, 12 px apart, each 64 px high at least,
  radius 16, a 1.5 px `border-default` edge, 16 px inside, a 44 px `surface-soft` square, radius
  14, with the 20 px icon in `brand-primary` (`message-square-warning`, `shield-alert`,
  `thumbs-up`, `lightbulb`), then the type's name, semibold. The chosen tile has a `brand-primary`
  edge on `surface-soft`, its square `brand-primary` with a white icon, and a 20 px
  `circle-check-big` at its end; under the pointer a tile's edge is `brand-primary`. Each radio is
  a real input laid over its whole tile, drawn as nothing (`appearance: none` with no fill or
  border, never opacity), with the tile as its label, so the tile
  takes the pointer and the keyboard (Tab to the group, the arrows between tiles), and the tile
  draws the chosen state and the keyboard's 3 px `brand-primary` ring 2 px outside it from the
  input's state (`has-checked`, `has-focus-visible`), with no script.
- **The corruption note**: `surface-soft`, radius 16, 16 px inside, a 20 px `shield-alert` in
  `brand-primary`, at small size in `text-secondary-on-soft`: "เรื่องทุจริต หากไม่สะดวกแจ้งผ่าน
  สำนักงาน แจ้งได้ที่ **สำนักงานสาธารณสุขจังหวัดแพร่** หรือ **ศูนย์ดำรงธรรม โทร 1567**", the two
  channels semibold in `text-primary` (Product Owner, #513 comment 7557846433, item 1); "1567" is a
  `tel:1567` link, underlined in `brand-primary` (#513 comment 7568283528, item 2).
- **Fields**: a label at label size, semibold, in `text-primary`, 8 px over its field; a required
  field's label ends with `*` in `status-error`, hidden from assistive technology (the field is
  `required`), and an optional one's with "(ไม่บังคับ)" in `text-secondary` at normal weight. A
  field is 52 px high (the details 7 rows), radius 14, a 1.5 px `border-input` edge on white, 16 px
  inside, its words at body size; the page's own focus ring. Each takes its `autocomplete` and
  input type (`name`; `tel`; `email`). Under the details, at their end, "ไม่เกิน 3,000 ตัวอักษร"
  in `text-secondary` at small size, static (#512 comment 7557355131, item 3; the field's
  `maxlength` is 3,000). The three optional fields run in two columns from `sm`, 20 px apart, one
  below; under them, with a 16 px `info`, "หากไม่ให้ช่องทางติดต่อ สำนักงานจะตอบกลับไม่ได้
  แต่ยังติดตามเรื่องด้วยเลขอ้างอิงได้" in `text-secondary` at small size.
- **The privacy notice and the button**: with a 16 px `lock`, "ข้อมูลที่กรอกส่งถึงผู้รับผิดชอบงาน
  ร้องเรียนของสำนักงานทางอีเมลเท่านั้น เว็บไซต์ไม่เก็บข้อมูลนี้ไว้" and the link
  "นโยบายความเป็นส่วนตัว" to `/pages/privacy`, underlined in `brand-primary`; then "ส่งเรื่อง"
  with a 20 px `send`, a `brand-primary` pill 52 px high, its words white at body size, semibold,
  32 px inside, `brand-dark` under the pointer, the card's width below `sm`.
- **A refused field** (no type, empty or whitespace-only details, details over 3,000 characters,
  an email that is no address): the server answers the form again with every value kept, under
  the title "แก้ไขข้อมูล – ร้องเรียน ชมเชย และเสนอแนะ", and first in the card the summary, an alert
  (`role="alert"`) in the failed send's alert's look: "ส่งเรื่องไม่ได้" over
  "ตรวจสอบช่องที่ทำเครื่องหมายด้านล่าง" (#513 comment 7568283528, item 1). Each refused field has
  `aria-invalid`, its edge in `status-error` (a tile's too), and, under it, its message at small
  size in `status-error`, named by its `aria-describedby` (the details' after the hint):
  "เลือกประเภทเรื่อง" under the tiles, each radio pointing to it; "กรอกรายละเอียดของเรื่อง" or
  "รายละเอียดยาวเกิน 3,000 ตัวอักษร"; "อีเมลไม่ถูกต้อง เช่น name@example.com" (#513 comment
  7557846433, item 2). The browser's own checks are
  off (`novalidate`), so the words are the page's.
- **A failed send**, first in the card: an alert (`role="alert"`), a 1.5 px `status-error` edge on
  `status-error-soft`, radius 16, 16 px inside, a 20 px `circle-alert` and "ส่งเรื่องไม่สำเร็จ" in
  `status-error`, semibold, then at small size in `text-primary` "ข้อความที่กรอกยังอยู่
  ลองกดส่งอีกครั้ง หรือโทร <telephone> ในเวลาทำการ", the number Office Contact's, semibold and a
  link while it is one number; without a telephone, "… หรือติดต่อสำนักงานในเวลาทำการ" (#513 comment
  7557846433, item 3). Every value is kept, and no Reference number shows.
- **Sent** (`FeedbackSent`), the card over the field's edge in the form's place, its parts 24 px
  apart: the 24 px `circle-check-big` in `brand-primary` with the H2 "ส่งเรื่องเรียบร้อยแล้ว" at H2
  size, bold; "เลขอ้างอิงของคุณ" at label size in `text-secondary`; the Reference number, bold in
  `brand-dark` with 0.06 em letter spacing and tabular figures, at H3 size below `sm` and H2 from
  `sm`, never broken across lines (#512 comment 7557355131, item 4); "จดหรือถ่ายภาพหน้าจอเก็บไว้
  ใช้แจ้งเมื่อโทรสอบถามความคืบหน้า" at small size in `text-secondary`; the handling sentence in a
  `surface-soft` pill with the 16 px `clock`, at label size, semibold in `brand-dark`, "1 วันทำการ"
  kept together as on the field; and
  "กลับหน้าติดต่อเรา" (`ActionLink` with `arrow`, outlined) to `/contact`.
- **The copy button** (Feature 018 #515; Product Owner, #515 comments 7577911855 and
  7578700272): "คัดลอก" with the 20 px `copy` in a wrapping row 12 px from the Reference number,
  beside it where the line holds both and under it, at its start, where not. A random number's
  letters move where that is: with the narrowest letters (eight L's) and the widest (eight W's),
  the button is under both at 320 and 375 px, beside both at 639 px, and at 414 px beside the L's
  and under the W's (`public-feedback.spec.ts` "a sent Feedback answers with its Reference
  number…", `letters`, at `8fb9472`, in Anuphan since #693). It is the outlined pill of "กลับหน้าติดต่อเรา": white, a 1 px
  `border-input` edge, `brand-primary` words at label size, semibold, 44 px high at least,
  `surface-soft` under the pointer, and the page's focus ring. A press, by pointer, Enter or
  Space, puts exactly the Reference number on the clipboard; the label becomes "คัดลอกแล้ว" with
  the 20 px `check` in place of `copy` until the next press, and a visually hidden status
  (`role="status"`) says "คัดลอกเลขอ้างอิงแล้ว". Where the browser refuses the copy, the label becomes "คัดลอกไม่ได้", the number is selected for a copy by
  hand, and the status says "คัดลอกไม่ได้ เลือกเลขอ้างอิงไว้ให้คัดลอกเองแล้ว". The three labels
  share one place, so the button keeps the width of the longest and a press never moves it. The
  button is the site's second client script, inline at the end of `FeedbackSent`, and a
  progressive enhancement: it is `hidden` in the HTML and shown only where the browser has the
  Clipboard API, so without JavaScript, or without that API, there is no button and the number
  stays selectable text.
- **"ติดต่อทางอื่น"** 48 px under the card: the H2 at H3 size, 16 px over `/contact`'s rows
  (`OfficeContactDetails` `other`, §9.10) without their card, in the order โทรศัพท์, เวลาทำการ, the
  address under "ยื่นเรื่องที่สำนักงาน" with "เปิดแผนที่", อีเมล, in one column below `sm` and two
  from `sm`, each only while its detail is set; no section when none is, and none in the sent
  state, as the prototype's sent page has it (variant A; #513 comment 7557846433, item 4, for the
  rows).
- **Motion** (§8.12): the heading's block and its lead rise in as the page opens, as on `/contact`;
  the breadcrumb, the handling pill, the card and "ติดต่อทางอื่น" show at once.
- The page works without JavaScript: the form posts to the page itself through the Astro Action
  `feedback`, which answers the sent, refused or failed state on the same address. Its one script,
  the copy button's, comes with the sent state alone; the form and the refused state have none.
- `tests/browser/public-feedback.spec.ts` reads the heading at the list heading's widths
  (`testHeadingOnField`), the pill, the card's place and look at 320, 375, 639, 640, 768, 1,023,
  1,024 and 1,440 px and its focus rings, its parts and their gaps, the tiles' layout, look and
  chosen state by pointer and keyboard, the fields, the button, "ติดต่อทางอื่น" with and without
  Office Contact, the refused and the sent states, the copy button's place, look, focus ring,
  clipboard, labels and status (and, with the browser's write refused or its Clipboard API
  missing, the refused label and the selection, or no button), the motion, the page without
  JavaScript with no copy button and the number selectable, and axe, focus and reflow at 1,440,
  375 and 320 px in each state it can reach; `public-shell.spec.ts` reads the copy button's script
  on the sent answer alone. The failed state is
  `tests/node/feedback.test.ts`' (the development runtime's JSON transport never fails), with the
  module's validation, Reference number, email and send order.

### 9.13 The lightbox

A picture opens large over the page it belongs to (Feature 019 #552; spec #551; `Lightbox.astro`,
`src/scripts/lightbox.ts`, `src/scripts/lightbox-view.ts`, `src/styles/lightbox.css`; PhotoSwipe
5.4.4). Three places have it: an Activity's photographs (§9.2), a Post page's picture (§9.2,
§9.3, §9.14), and a News item's further pictures (§9.3).

- **What opens:** an Activity's photos are one set, the folded ones too, and so are a News item's further
  pictures, with the counter "3 / 12",
  the previous and next buttons, on a touch screen too, the left and right arrow keys and a swipe.
  Three photos or more go round, and two stop at each end, where the button that leads nowhere is
  gone. One photo, and a Post page's picture, opens alone, with neither counter nor side buttons.
  The lightbox shows no caption.
- **Zoom:** a picture opens whole, at most at its file's own size. A click on it, the zoom button,
  the Z key (by its place on the keyboard, so on a Thai layout too), a double tap and two fingers
  zoom it; zoomed, it moves by drag and with the arrow keys, left and right only where it is open
  alone. The zoom button and the Z key show a Post page's picture that is taller than wide, as a One
  Page is, from its top left corner, and any other picture from its middle; the other ways zoom
  where they touch (Product Owner, 2026-12-15: #552 comment 7727395557 P4). The picture's top can be
  moved clear of the controls. A picture already at its full size has no zoom
  button. The button's icon is `zoom-in`, and `zoom-out` while zoomed, when it is also named as
  pressed.
- **Closing:** the close button, Escape, the browser's Back, a press on the ground beside the
  picture and a swipe up or down. The page is where it was, with the focus on the link that opened
  it. Back stays on the page; after any other way the next Back goes where it would have, and
  Forward shows no lightbox. A tap on the picture does nothing, and pinching it small does not
  close it (the same comment, P2 and P3).
- **The look:** the ground is `text-primary` at 95 %. Each button is a 48 px round disc, and the
  counter a pill of the same height, in solid `text-primary` with `surface-base` on it, so they read
  over a white One Page too (P1); a button's disc is `brand-primary` under the pointer, and its
  `accent-warm` focus ring lies inside the disc. The icons are Lucide's at 20 px: `x`, `zoom-in`,
  `zoom-out`, `chevron-left`, `chevron-right`, and `loader-circle` while a picture takes longer than
  half a second to load. Controls keep 8 px from the window's edges and from each other, and their
  size with larger text, where only the counter's grows.
- **Names:** the dialog is "ดูภาพ", and its buttons "ปิด", "ซูมภาพ", "ภาพก่อนหน้า" and "ภาพถัดไป". A
  picture keeps the name it has on the page. The page behind is inert while it is open.
- **Motion:** it fades in and out and zooms smoothly only where motion is allowed. A button or an
  arrow key shows the next photo at once; a swipe or a drag carries the picture with the finger and
  lets it glide to rest, with reduced motion too.
- **Without it:** the link opens the file, where the code does not load, has not come within five
  seconds (P5) or cannot run, and for a picture whose size EmDash did not record, which is no part of the
  set or its count. Ctrl+click opens the file in a new tab. A picture that fails to load shows "ไม่สามารถแสดงภาพนี้ได้" in its
  place, and the controls go on working.
- **Its cost:** a page with none of the places asks for none of it. A page with one carries a small
  script, and the library loads when a picture is first opened. It shows the files as they were
  uploaded (ADR 0003).

### 9.14 A Health Content page

Feature 021 #700 (spec #692 "Health Content page"; Product Owner, 2026-12-28: #700 comment 8154288090).

- **The hero** (`InnerHero`, §7.9) is a News item's (§9.3) and holds, one under another: the breadcrumb,
  whose last name takes a line of its own below `sm` (§7.5), "เผยแพร่" and the publication date, the title as
  the page's one H1 in `page-title-44`, the summary, "ทบทวนล่าสุด" and the date staff last reviewed it, and
  the Health Topics as chips, each to the list narrowed to it (§7.9). Both dates are `14` in
  `text-secondary-on-soft` (the same comment, item 3), and neither breaks in two, at a text size of 200 % too. The next review date is for staff and does not show.
- **The picture** is a News item's too (`HeroPicture`, §9.3): whole in the hero's card, with "เปิดภาพขนาดเต็ม"
  and the lightbox (§9.13), `syringe` and `heart` at the card's corners. Without one, or when its media item
  was deleted, the hero is centred, with `heart` and `syringe` at its two upper corners alone.
- **The text** (`StoryText`, §9.3) is one centred column on white, 960 px wide at most: the body
  (`RichText`), pictures at its end included, then "แหล่งที่มา" 32 px under it, `15` in `text-secondary`, with
  a 1 px `border-default` rule 16 px over it. A source without a body has no rule (the same comment, item 4).
- **"ความรู้สุขภาพอื่น"** (`OtherHealthContent`) is the page's foot (§9): the two newest other Health Content
  as text cards (§7.3), white on `bg-page`, each naming its first Health Topic, with the link
  "ความรู้สุขภาพทั้งหมด".
- **A part the item lacks** is left out with its room, and the hero's wave has the colour of the section that
  follows. An item alone, with none of them, ends 28 to 56 px under its hero.
- **Motion** (§8.12): the hero's drawings play their round, and the foot's heading and cards reveal; the rest
  shows at once.
- `tests/browser/public-health.spec.ts` "a Health Content item's page on the light hero" reads the page, with
  a picture and without one, and `public-posts.spec.ts` its lightbox. §3.2 has the contrast readings.

## 10. Acceptance and known limits

**What the Product Owner picked for the Homepage and the shell** on the Feature 008 prototype
(spec #239 "Decisions the Product Owner made"):

- a new design, page by page, in variant H's look, on the tokens' colours and radii and Noto Sans
  Thai (§2);
- the Leadership strip before Latest News, compact ("เห็นด้วยกับแบบที่ 2"), with the first three
  Leadership;
- a header without "ติดต่อเรา" ("เอาปุ่ม ติดต่อเรา ใน header ออกด้วย"), with a search link and no
  utility bar (#239 comment 6786536858);
- Quick Access out of view, by an empty menu ("ฉันคิดว่าทางลัดสามารถตัดออกได้เลย");
- the Announcements' category badges in separate colours ("bage ของประกาศควรแยกสีนะ"), and five
  Activities;
- the new colours and type sizes, the tablet range from 640 px, the new copy, no map stand-in, the
  Service's icon and the prototype's motion (#239 comments 6786536858 and 6786631899), then
  decorations that stand still (#249 comment 6838503280).

The prototype's variant H, on the branch `prototype/home-redesign`, is the visual reference
(`docs/prototypes/home-redesign.md` there). Each ticket's decisions are on #240 to #249 and in
§13. The Product Owner accepted the feature on #239 (comment 6841960594),
with the evidence round of #250 (`docs/evidence/250-homepage-redesign-evidence-round.md`), which
names what the evidence does not cover.

**What the Product Owner picked for the News lists and the Post page** on the Feature 009
prototype, after the Homepage as it is built and not its prototype ("design หน้าแรก (ปัจจุบัน)"),
each answered "ตามที่แนะนำ" or picked from offered options on 2026-11-13 (spec #280 "Decisions the
Product Owner made", whose numbers these are):

- the scope: the three lists and the Post page of all three kinds, `/activities` and every other
  page left for their own features; every earlier behaviour, address and read as it is; no new
  field, address or section; and the Homepage's motion with no new effect;
- the lists' heading on the deep field with the cards over its edge (1, 12), and the newest item
  large on a first page that no Health Topic narrows, laid out by the number of items (2, 13);
- `/news` headed as the Homepage's section, "ข่าวสาร" and "ข่าวประชาสัมพันธ์", its head, menu and
  breadcrumb still "ข่าวสาร" (3), with a pill link to Health News (5);
- a small card's date, dot and label on one line (4), titles in three lines at most and summaries
  in two from 640 px (10), a full page at two columns ending with one card alone (11), and the
  Homepage's hover in place of #193's ring and green underlined title (15);
- the Post page's header on the field and its picture in a white frame over the field's edge (6),
  its text on the page's colour (7), its Health Topics as the chips the Homepage had then (8), an Activity's
  photos under a section heading (9), and "เผยแพร่" before the date (16);
- what moves (14): a heading and a Post page's frame rise in, a list's cards reveal and lift.

**What the Product Owner decided while the tickets were built,** each on its ticket:

- the link to Health News at the heading's upper right from 640 px, as the prototype has it
  (#281 comment 6846855734), and no `surface-soft` glow on the field (#281 comment 6847783611);
- a list card's focus ring with a white band (#283 comment 6854670042), the label under the date
  below 640 px (#283 comment 6855983271), and `05` §5.1's crop amended for staff (#283 comment
  6855158989);
- the large card's label pill filled `brand-dark` at 40 % and a list card's pictures without a
  placeholder (#284 comment 6870867641), and a long label under the date, never cut (#284 comment
  6871942671);
- a post's chips as the chip the Homepage had then, whole, 44 px high, and the photos' heading 24 / 28 px
  above them (#286 comment 6876267675);
- an Activity's details card after the frame below 1,024 px and the text 32 px under the frame
  (#285 comment 6877659654), and the frame 4.25 rem under the field's top when the breadcrumb wraps
  and the breadcrumb shown at once (#285 comment 6878495201).

The prototype's variant C, on the branch `prototype/news-post-redesign` at `427f5c8`, is the
visual reference (`docs/prototypes/news-post-redesign.md` there). Each ticket's decisions are on
#281 to #286 and in §13. The evidence round of #287
(`docs/evidence/287-news-post-redesign-evidence-round.md`) measures the pages and names what the
evidence does not cover. The Product Owner accepted the feature on #280 (comment 6891402807).

**What the Product Owner picked for the Activities, Announcements and Documents pages** on the
Feature 010 prototype, after the Homepage and Feature 009's pages as they are built, each answered
"ตามที่แนะนำ" on 2026-11-15 (spec #311 "Decisions the Product Owner made", whose numbers these
are; #311 comment 6895825492):

- the scope: the five pages in one feature; every read, order, page size, filter, address, head
  tag, 404 and preview behaviour as it is; no new field, address or section; and the Homepage's
  motion with no new effect (1, 5);
- the new Document row on `/documents` and under an Announcement's "เอกสารที่เกี่ยวข้อง" only, and
  every other page's Document row as it is until its own feature (2);
- each list headed as Feature 009's lists, with its label, H1 and icon and no pill link (3), and
  `/documents`' filter form over the field's edge (4);
- `/activities` with Feature 009's list cards, not the Homepage's tiles, the newest large on a
  first page by count, and a card's line of the date, a dot and the place (6, 12);
- the Announcements list with the Homepage's Announcement row, a closed one's tile and label in
  `status-closed` (7, 13);
- `/documents` with rows, not cards (14): the download, or "ไฟล์ไม่พร้อมให้บริการ", and a status label
  only on a superseded or expired Document (8); the title and the download as two links, no link
  over the row (16); the download under the text below 1,024 px (17);
- an Announcement's and a Document's page with the Post page's header on the field and one card
  over its lower edge (9, 15), and "เอกสารที่เกี่ยวข้อง" with the Homepage's section heading (10);
- **Current Announcement** in `GLOSSARY.md` (11).

**What the Product Owner decided while the tickets were built,** each on its ticket:

- the white band beside the focus ring of a card over the field (#312 comment 6897891014), which
  the list card has had since #313;
- the second list card's ring at 1,024 px left to #322, outside the feature (#313 comment
  6903865541); a small card's place on one line below 640 px, no mark before the place, and the
  large card's layouts as `/news` has them (#313 comment 6905240669);
- a closed Announcement row's type badge in its colour (#314 comment 6906496480);
- a Document row's title in `text-primary`, `brand-primary` and underlined under the pointer on its
  own link only (#315 comment 6908747140), and the full download on a superseded or expired
  Document's row (#315 comment 6909993217);
- an Announcement without a details row: no card, and the field 40 / 48 px under the header (#316
  comment 6912742335); its status in the card only, the card's full details, and the Homepage's
  section heading over the related Documents (#316 comment 6913757888);
- a Document's successor note after the card, its status in the header's pill and in the details,
  the H2 "ไฟล์เอกสาร" above the unavailable notice, and a download whose words take two lines,
  centred, when one cannot hold them (#317 comment 6918054121).

The prototype's variants, on the branch `prototype/activities-announcements-documents` at
`4b8aa22`, are the visual reference (`docs/prototypes/activities-announcements-documents.md`
there). Each ticket's decisions are on #312 to #317 and in §13. The evidence round of #318
(`docs/evidence/318-activities-announcements-documents-evidence-round.md`) measures the pages and
names what the evidence does not cover, which the Product Owner accepted after the walkthrough
(#318 comment 6935876072). The Product Owner accepted the feature on #311 (comment 6936494700).

**What the Product Owner picked for the Health Information hub, the Health Reports, Services and
Health Services pages** on the Feature 011 prototype, after the Homepage and Features 009 and 010's
pages as they are built, each answered "ตามที่แนะนำ" on 2026-11-17 (spec #338 "Decisions the
Product Owner made", whose numbers these are; #338 comment 6941491587):

- the scope: the seven pages in one feature, `/health` among them; every read, order, page size,
  filter, address, head tag, 404 and preview behaviour as it is; no new field, address or section;
  the model and the Admin as they are; and the Homepage's motion with no new effect (1, 2, 7);
- the new Health Service row on the directory and under a Service's "หน่วยบริการสุขภาพที่ให้บริการนี้",
  Feature 010's related Documents on a Service's page, and every other page's rows and
  the ITA landing's card as they are until their own feature (2, 3);
- a Health Report's file as a Document's page holds its file, and `DocumentDownload.astro` gone
  (4, #334);
- each list headed as Feature 009's lists, with its label, H1 and icon (5), and `/services`' and
  `/health-services`' filter forms over the field's edge (6);
- `/health`'s two destinations as the Homepage's Quick Access tiles, side by side at every width
  (13);
- `/services` with the Homepage's Frequently Used Service card, shared, in a plain grid of three,
  two and one at any count, and its two related links under the lead (13, 15); the card's summary
  in `text-secondary-on-soft`, on the Homepage too (20), and the `card` shadow at rest off the
  field (21);
- `/health-services` with rows, not cards (16), and "เปิดแผนที่" in a row when the Health Service has
  coordinates, named with the Health Service, as a Document row's download (12);
- `/health/reports` with a row whose tile holds the fiscal year, never dating a report by its
  publication, and no download (1, 17);
- the three pages with the Post page's header on the field and one card over its lower edge,
  holding first what a citizen came for: the report's file, the Service's provider, the Health
  Service's location (8 to 11); a Health Service's Services as the catalog's cards and a Service's
  Health Services as the directory's rows (18);
- the Homepage's H2 "หน่วยบริการสุขภาพในอำเภอสอง" as it is, and no new term in `GLOSSARY.md` (14).

**What the Product Owner decided while the tickets were built,** each on its ticket:

- a `/health` tile's label an H2 there only, the Homepage's tiles with no heading (#339 comment
  6941979791); the tiles ending on the field's edge from 640 px, the links under `/services`' lead
  keeping their colour under the pointer and showing at once, and no balanced wrapping on a tile's
  H2 (#339 comment 6943764346);
- the Service cards' short last lines as built, and the Homepage's Service card's focus ring as
  Feature 008 accepted it, its reading recorded (#340 comment 6947302659);
- a directory row's "เปิดแผนที่" semibold with a 20 px `map-pin`, and its facts line with
  `MetaLine`'s "•" (#341 comment 6966593423); the name underlined on its own link only, and a row
  without coordinates whose text runs on into the map's place from 1,024 px (#341 comment
  6967772153);
- a Health Report row's title turning at once under the pointer, the banded ring alone under the
  keyboard's focus, and a facts line's dot at a line's end left to #353, outside the feature (#342
  comment 6971829798);
- the report Document's title link a text line high (#343 comment 6975126191);
- a Service's offering Health Services by name, as before, and one outlined pill per Service
  Category (#344 comment 6979384685); "ไปยังเว็บไซต์ของบริการ"'s arrow on a line of its own at 375 and
  320 px (#344 comment 6981324830);
- an inactive Health Service still listing its Services, its official name under the H1 with no
  label, and four shared or earlier details as they are (#345 comment 6995945811).

The prototype's variants, on the branch `prototype/health-reports-services-health-services` at
`a6a5c14` (the picks at `fd82f59`, then decisions 20 and 21), are the visual reference (`docs/prototypes/health-reports-services-health-services.md`
there). Each ticket's decisions are on #339 to #345 and in §13. The evidence round of #346
(`docs/evidence/346-health-reports-services-health-services-evidence-round.md`) measures the pages
and names what the evidence does not cover, which the Product Owner accepted after the walkthrough
(#346 comment 6997998925). The Product Owner accepted the feature on #338 (comment 6999055380).

**What the Product Owner picked for the About pages, the Contact page and a Basic Page** on the
Feature 012 prototype, after the Homepage and Features 009 to 011's pages as they are built, the
grill's fifteen questions each answered "ตามที่แนะนำ" and the prototype's four picks each the
recommended option, on 2026-11-19 (spec #365 "Decisions the Product Owner made", whose numbers
these are; #365 comment 7000119315):

- the scope: the nine routes, look only; every read, order, page size, canonical address, head
  tag, preview, 404, the 301s of `/pages/about` and `/pages/organization`, `/about` without its
  Basic Page, the breadcrumbs and the empty states' words as they are; no new field, address or
  section; the model and the Admin as they are (1); the prototype's content and the seams under
  spec #365 "Testing Decisions" (6);
- a Basic Page, on `/pages/{slug}`, `/about/organization` and `/about`, with the Post page's
  header on the field, no pill, tile or frame, its body in the 48 rem text column, and `/about`
  without its page under the H1 "เกี่ยวกับเรา" with no lead (2);
- every Basic Page's related Documents as Feature 010's section with their downloads, the old
  heading, rows and the option between them gone (3);
- the list pages and `/contact` headed as the other lists, each with its label, H1 and icon, and
  no pill link or links under the lead (4); the About Document pages with the Document
  repository's rows over the field's edge and no filter form, `DocumentRow` gone (5);
- the motion of Features 009 to 011's pages, with no new effect (7); a plain grid at every count,
  and no channels section without a channel (8); a list's empty state over the field's edge,
  `/contact` with nothing set ending its field under the lead, and a Basic Page with neither body
  nor related Documents ending with its field (9);
- `/about` with its six sub-pages as `/health`'s tiles over the field's edge, each label an H2,
  then its body and related Documents (10, P1 A);
- Leadership with the first leader in a featured card across the row and the others in white
  cards (11, P2 C), and Personnel with a white panel per unit, its people as compact rows with
  "ช่องทางติดต่อ" over their public contact (12, P3 A), both with the Leadership strip's ringed
  circle;
- `/contact` with Office Contact's details in a white card over the field's edge, a row per detail
  with its icon, and the channels under `share-2` and the label "ติดต่อ" (13, P4 A);
- no new term in `GLOSSARY.md` and no ADR.

**What the Product Owner decided while the tickets were built,** each on its ticket:

- an About Document row's facts line opening with the Document Type, its title clamped at two
  lines on a phone, and the type's empty state without a link onward or a year filter (#366
  comment 7003590828);
- a leader's name and position wrapping at a word boundary in the card's text column, the featured
  leader's picture loading lazily, and the second of two leaders alone in its row (#367 comment
  7006867147);
- a long unit name beside its tile below 640 px (#370 comment 7010716854, below);
- a Basic Page's body that opens with a heading starting lower than 32 / 40 px under the field,
  left to #380; `PostHeader`'s summary wrapping an unbroken run of characters anywhere, on every
  Post page; and the gate's taste notes as built: the related Documents' H2 larger than the body's
  headings, two related Documents alike at 320 px under the row's two-line clamp, the H1 without
  balanced wrapping (#368 comment 7028435491);
- the Quick Access tile's outline under forced colours left to #383, on `/about` as on the Homepage
  and `/health` (#371 comment 7031308188);
- `/contact`'s route buttons semibold with the 16 px `arrow-right`, and a telephone number that is
  not one number shown as plain text at H3 size, semibold, in `text-primary` (#369 comment
  7034812318); the route cards'
  and the filled pill's outlines under forced colours left to #383, and the gate's design
  suggestions as built (#369 comment 7037025716).

The prototype's variants, on the branch `prototype/about-contact-pages` at `e666f30` (the picks
recorded over `d69caed`), are the visual reference (`docs/prototypes/about-contact-pages.md`
there). Each ticket's decisions are on #366 to #371 and in §13. The evidence round of #372
(`docs/evidence/372-about-contact-basic-page-evidence-round.md`) measures the pages and names what
the evidence does not cover, which the Product Owner accepted after the walkthrough (#372 comment
7043481056). The Product Owner accepted the feature on #365 (comment 7060805067).

**What the Product Owner picked for the ITA pages** on the Feature 013 prototype, after the
Homepage and Features 009 to 012's pages as they are built, the grill's thirteen questions each
answered "ตามที่แนะนำ" and the prototype's four picks made through the session's question tool,
on 2026-11-22 (spec #392 "Decisions the Product Owner made", whose numbers these are; #392 comment
7075910252):

- the scope: the three pages, look only; every read, order, the words of each H1, lead, title and
  description, canonical address, head tag, the signed preview link and `noindex`, 404, the rule
  that tells a fiscal year from a slug, the breadcrumbs, the table of contents and its
  `#requirement-n` addresses, the Requirement cards open at first and closing without JavaScript,
  the neighbour links within one fiscal year, the empty state's words and how Evidence and
  unavailable files are counted as they are; no new field, address or section; the model and the
  Admin as they are; `QuickLinkCard` gone and the earlier page heading on `/search` alone (1);
- the landing and a fiscal year's page headed as the lists, under the label "ITA", with
  `shield-check` and `calendar-check`, and no pill link or links under the lead (2);
- a MOIT's page with the Post page's header on the field (3), as decision 13 changes it;
- the Evidence pills with their look and rules as they are (4); the prototype's content and the
  seams under spec #392 "Testing Decisions" (5);
- the motion of Features 009 to 012's pages: the headers rise, the year cards and the MOIT rows
  reveal, a MOIT's body shows at once (6);
- a plain grid of year cards at every count, three to a row from `lg`, two from `sm` and one below,
  and the landing's empty state over the field's edge; a year's page has no empty state (7);
- small text on the field in `surface-base`, and "MOIT n" in a MOIT's H1 in `accent-warm`, which
  reads 3:1 or more at the five widths (8); the year in each card an H2 (9);
- `DESIGN.md` changed with each ticket, no new term in `GLOSSARY.md` and no ADR (10);
- the landing with the large white year card and its gradient `calendar-check` tile (11, P1 B,
  which the Product Owner chose in the session over the first answer, A, the Quick Access tile);
- a fiscal year's page with a white row per MOIT and its gradient "MOIT n" tile (12, P2 A);
- a MOIT's page with its table of contents in a white panel and its first card over the field's
  edge, a Requirement's number on a soft tile (P3 B), and the fiscal year in the header's outlined
  pill over an H1 no larger than H2 size (P4), which changed decision 3's Post-page H1 sizes and
  plain year line (13).

**What the Product Owner decided while the tickets were built,** each on its ticket:

- the Homepage Quick Link's list form, on `/health` and `/about`, losing its focus ring's band under
  the pointer, a band the year card keeps (#393), left to a ticket after Feature 013, #408
  (#393 comment 7076682722, below);
- a date that `DateText` splits across two lines, left to #409 (#395 comment 7079177230, item 1, below), and
  "หน่วยงาน" breaking inside the word in a MOIT's H1 (item 2), which §4.1's list keeps whole since #705;
- a MOIT whose Requirements hold no Evidence lying over the field's edge as every MOIT with a
  card does, only a MOIT without any block ending with its field; and below `sm` a card's chevron
  centred on its number's tile, or on the title's first line without a tile (#396 comment
  7080124411);
- a Requirement card's head with a one-line title below `sm` as built, the title centred on the
  tile and the count's pill 8 px under the tile's line (§9.11); a focus ring left 1 to 7 px below
  the window while tabbing forward, left to #411 for the whole site; and the gate's taste
  suggestions on a MOIT's page as built: the next MOIT's card from the page's midpoint from `lg`,
  numbers alone in the table of contents below `lg`, a sticky panel taller than the window ending
  flush, no pointer change on a card's head beyond the cursor, and the counts without
  `tabular-nums` (#396 comment 7081797338);
- after the walkthrough, the row's gradient tile light wherever it shows (the Document's file tile,
  a MOIT's row and a Health Report's row) and `/health`'s and `/about`'s cards as `/services`',
  left to a feature after Feature 013, #412, the feature handed off as built (#397 comment
  7091473095).

The prototype's variants, on the branch `prototype/ita-redesign` at `a59b8f5` (`c625b57` the build,
`6087b81` the changed P1), are the visual reference (`docs/prototypes/ita-redesign.md` there).
Each ticket's decisions are on #393 to #396 and in §13. The evidence round of #397
(`docs/evidence/397-ita-pages-evidence-round.md`) measures the pages and names what the evidence
does not cover, which the Product Owner accepted after the walkthrough (#397 comment 7091473095).
The Product Owner accepted the feature on #392 (comment 7092932555).

**What the Product Owner picked for the light row tile and the cards** on the Feature 014
prototype, after the pages of Features 009 to 013 as they are built, the grill's eleven questions
each answered "ตามที่แนะนำ" and the prototype's three picks and the seams made through the
session's question tool, each the "(Recommended)" option, on 2026-11-23 (spec #417 "Decisions the
Product Owner made", whose numbers these are; #417 comment 7094711736):

- every row tile of 68 px (92 px from `sm`) light, one tile for all of them: the Document row's
  file tile wherever it shows, a MOIT's row, a Health Report's row, a current Announcement's date
  tile on the Homepage and on `/announcements`, and a Health Service's hospital tile; the section
  heading's tile, the ITA year card's tile and the 48 px tile of a card without a picture keep
  their gradient (1); the tile still under the pointer (3);
- each card's icon its destination's heading icon, and `network`, new to the site, for
  โครงสร้างองค์กร (4); a card's summary its destination's lead, for โครงสร้างองค์กร the published
  `organization` page's summary and none without it (5);
- `/about` in the Service catalog's grid, one, two and three to a row, and `/health` one to a row
  below `sm` and two from `sm` (6); the cards the catalog's card whole: `brand-primary` under the
  pointer, the lift, the circle, the tile `accent-warm`, the ring inside the card and the reveal
  (7);
- the Homepage's Quick Access as it is, the Quick Access tile's list form gone and #408 with it,
  and the #393 retro's hover check in `tests/node/public-hover.test.ts` (8);
- one prototype at the five widths, the tile's size and radii as they are (10); the answers and
  picks on the spec issue, and the spec closing #412 and #408 (11); the seams under spec #417
  "Testing Decisions", each one the site already had (15);
- the tile flat `surface-soft`, its icon, number or day `brand-primary` and its second line
  `brand-dark` (12, P1 A, over B's light gradient and C's second line on an `accent-warm` pill;
  decision 2 named the variants);
- a closed Announcement's tile white with a `border-default` edge and its lines `text-secondary`
  (13, P2, over the tile in `status-closed`; decision 9 named the two);
- the cards with the summary from `sm` (14, P3), five of `/about`'s six summaries ending
  "ของสำนักงานสาธารณสุขอำเภอสอง", as the Product Owner saw them.

**What the Product Owner decided while the tickets were built,** each on its ticket:

- the light tile on a white row without a hairline at its edge, and its numbers without
  `tabular-nums` (#418 comment 7096650557, items 1 and 2);
- an Announcement's date tile read by assistive technology, as before, the one row tile that is,
  since the row gives its date nowhere else (#419 comment 7100237929); and a closed
  Announcement's tile on the list's first page read by the suite through `gotoListing`, with no
  assertion on the page it lands on, its look on the first page shown by the demo dataset's
  `/announcements` (#419 comment 7102628698);
- `touch-action: manipulation`, set nowhere on the site, and the room under `/health`'s two cards
  at 1,440 px left out of #420 and listed in its pull request, since neither is the cards' own
  (#420 comment 7106846593).

The prototype's variants, on the branch `prototype/light-tile-cards` at `46daee8`, are the visual
reference (`docs/prototypes/light-tile-cards.md` there). Each ticket's decisions are on #418 to
#420 and in §13. The evidence round of #421
(`docs/evidence/421-light-tile-cards-evidence-round.md`) measures the pages and names what the
evidence does not cover, which the Product Owner accepted after the walkthrough, answering "Pass"
(#421 comment 7118897822). The Product Owner accepted the feature on #417 (comment 7120317286).

**What the Product Owner picked for Search and the 404 page** on the Feature 015 prototype, after
the Homepage and Features 009 to 014's pages as they are built, the grill's eleven questions in two
rounds each answered "ตามที่แนะนำ" and the prototype's three picks and the seams made through the
session's question tool, each the "(Recommended)" option, on 2026-11-24 (spec #432 "Decisions the
Product Owner made", whose numbers these are; #432 comment 7121642793):

- presentation only: the matching and ranking, the eight groups and their counts, a group at 0
  still a link, `?q=`, `?group=` and `?page=`, 20 results to a page, `noindex` and the canonical
  address `/search`, the 500 of a failed search, every state's words, the snippet and its marks,
  the 404 page's status and its non-disclosure (`03` §17), the model and the Admin as they are, and
  `PageHeading` gone (1);
- `/search` headed on the deep field as every list, the label "ค้นหา" over the H1 "ค้นหาข้อมูล" with
  `search`, its breadcrumb หน้าแรก › ค้นหา on the field, its title in the head and its breadcrumb
  "ค้นหา" (2);
- a result one link over its whole row, as an Announcement's and a Health Report's (3);
- the start state the heading, the lead and the field alone, with no browse links; with a query no
  lead, and at 375 px the first result no lower than its 706 px in `main` at `0c8d3b7` (4);
- the 404 page with the site search in place of its "ค้นหาข้อมูล" link, keeping "กลับไปหน้าแรก" and
  "ติดต่อเรา", the feature's one new behaviour (5); its H1 and sentence kept, no breadcrumb, the
  label "ขออภัย" and `search-x` (6);
- a site-wide 500 page out of scope, decided with the production track (7);
- every empty state a white card over the field's edge, a tile's icon its kind's list heading icon,
  motion, the pager and the focus rings the lists', and no `GLOSSARY.md` term and no ADR (8);
- the search field's place: the hero's white pill on the field under the heading, with no visible
  label; with results the groups and the count on a white card over the field's edge, with nothing
  to show the empty state over it, and in the start state nothing over it (9, P1 B, over A's form
  on a white card over the edge);
- a result's row with the light row tile holding its kind's list heading icon, `info` for a Basic
  Page (10, P2, over the row without a tile);
- the 404 page with a list's heading on the field, the pill, and "กลับไปหน้าแรก" and "ติดต่อเรา" as
  `/services`' links under its lead, without its three buttons (11, P3 A, over B's large "404" on
  the field);
- the seams under spec #432 "Testing Decisions", the public browser suites and node:test on a
  `src/lib` module, each one the site already had.

**What the Product Owner decided while the tickets were built,** each on its ticket:

- the label over a heading keeping the slashes it draws in CSS, which assistive technology reads
  ("/ค้นหา/", "/ขออภัย/"), as on every page since Feature 008: no Feature 015 ticket changes it, and
  an issue opened after the feature's release takes it up across the site (#433 comment
  7123324643, below);
- a result's row under the pointer with reduced motion preferred as the Health Report row's, the
  title and the circle changing while the `card` shadow stays and the row keeps still; and one row,
  `LinkRow`, shared by the Announcement's, the Health Report's and a result's rows, each looking as
  it did (#434 comment 7124814084, items 1 and 2);
- the search pill's focus ring: in #436's walkthrough the Product Owner asked that the field show
  no border under focus, and picked, from close-ups of three looks, the whole pill taking the
  `accent-warm` ring of the parts on the field, its button keeping its own, fixed in #436 before
  the hand-off (option A, over the pill's edge in `brand-primary` inside its white; #436 comment
  7135305142).

The prototype's variants, on the branch `prototype/search-404` at `15b653e`, are the visual
reference (`docs/prototypes/search-404.md` there). Each ticket's decisions are on #433 to #436 and
in §13. The evidence round of #436 (`docs/evidence/436-search-404-evidence-round.md`) measures the
pages and names what the evidence does not cover, which the Product Owner accepted after the
walkthrough, answering "ผ่าน" (pass) and "ยอมรับตามรายการ" (accept as listed) (#436 comment
7135305142). With the feature every public page has the new design. The Product Owner accepted
the feature on #432 (comment 7151135270).

**What the Product Owner picked** on the Feature 006 prototype, with the legacy site's real
content (spec #144 Further Notes). The picks for posts, cards and titles stand; on the Homepage,
Feature 008's picks above take the place of the smaller Featured title and the shorter phone page:

- the current design over three new variants: "ฉันคิดว่าแบบเดิมที่เราทำมันยังดีกว่าที่คุณเสนอมาอีกนะ";
- the Featured picture whole and a smaller Featured title, titles that keep Thai words whole, and
  a shorter phone Homepage ("โอเค เฉพาะหน้าแรก");
- cards that keep the centre crop ("คงครอปกลางภาพแบบเดิม (แนะนำ)");
- posts in two columns ("สองคอลัมน์"), with a picture that stays in view ("ลอยตาม (แนะนำ)");
- an Activity's photos as folding thumbnails ("รูปย่อ + พับส่วนเกิน (แนะนำ)").

The prototype's variant 4, "ปัจจุบัน + แก้จุด", on the branch `prototype/design`, is the visual
reference (`docs/prototypes/design-variants.md` there). Each ticket's decisions are on #145 to
#149, and its screenshots are in its pull request. The Product Owner accepts the design with
Feature 006, after walking through the Homepage on a phone and a desktop, a News post, an Activity
with many photos and a Health Content post (spec #144 "Evidence, not gates").

**Known limits**, each kept by the Product Owner:

- **Thai titles** (#145 comment 6625100804):
  - the list is curated, so a compound it does not name can still break, and a new word needs a
    code change;
  - summaries still break inside words, such as "ออกกำลัง / กาย";
  - a configured header title can occupy multiple lines; its space and type follow §7.4;
  - `--header-offset` is a fixed 68 px (§3.1), so under a header made taller than that by a long
    configured title or tagline, what focus scrolls to can sit partly under the header (Product
    Owner, #240 comment 6788678539).
- **A Quick Access tile's height** grows with its label, and its row's with it (§8.11).
- **The Homepage's height** moves with the titles and the number of items (§8.2).
- **The Homepage's motion** (#249 comment 6838503280):
  - a section's reveal runs only in a browser with scroll-driven animation; elsewhere the page
    shows whole from the start (§8.12);
  - a loading picture's shimmer runs on the page's clock, so a picture that loads later has the
    resting box behind it.
- **The News lists** (#698) and **the Activities list** (#701): a full first page has eleven cards under the hero's, so its last row ends
  one card short, at two columns and at three (§7.9).
- **The download of a Document row and of a Health Report's file** takes two lines below 640 px when its words do
  not fit one, its type and size kept whole (§7.3, §9.6; #317 comment 6918054121).
- **The header on the field** of a Health Report's
  and a Service's page, `/about` and `/about/organization` can end its H1 with one word on its
  last line (`PostHeader`; #318 comment 6935876072, item 3; for a Health Report's page and a Service's, #346
  comment 6997998925, item 3; for a Basic Page, #368 comment 7028435491, item 3).
- **"ติดต่อเรา" in the unavailable notice** on a Health Report's page is a link about 22 px high inside its
  sentence until the page's ticket; on a Document's page it is 44 px high since #705 (#318 comment 6919234068).
  The Health Report's (52 × 22 px at the five widths, measured at `9f31dc0` with `scripts/capture-with-fixtures.ts`'s close-up on the report pages of `scripts/screenshot-fixtures/lists-by-count.ts`, `docs/evidence/346-health-reports-services-health-services-evidence-round.md`; #346 comment 6997998925, item 3).
- **The catalog's card's focus ring** lies on the card's own white at 5.51:1 or more,
  as Feature 008 accepted it (#242 comment 6797113372, item 2; #340 comment 6947302659, item 3).
  The same card over the field's edge on `/health` and `/about` reads the same way since Feature
  014: 1 to 2 % of the first row's neighbours under 3:1 at the corners, 5.78:1 or more under the
  ring (#420 at `2b70970`; spec #417 decision 7, the ring inside the card's edge with no band).
- **"ไปยังเว็บไซต์ของบริการ"** in a Service's card takes its ↗ on a line of its own at 375 and
  320 px, the link as before in a narrower box (§9.7; #344 comment 6981324830).
- **A facts line** (`MetaLine`) that wraps can end a line with its dot, on a Service's Health Service rows and the
  Health Report rows as on the Document row; #353 takes it up outside Feature 011 (#342 comment
  6971829798, item 4).
- **On a Service's page** (#345 comment 6995945811, item 3) `DetailItem`'s term sits about 3 px above its value
  from 640 px, as before.
- **A unit's name on `/about/personnel`** below 640 px sits beside its 40 px tile in 196 px at
  320 px, so a long name takes three lines and Thai breaks it inside a compound
  ("ผู้|บริโภค"); nothing overflows (§7.3; #370 comment 7010716854). A leader's or a person's name
  and position wrap at a word boundary in their text column (#367 comment 7006867147, item 1).
- **A rich-text body that opens with a heading** starts 64 px under the field below 1,024 px and
  72 px from 1,024 px on `/about/organization`, and 80 px under the tiles on `/about`, in place of 32 / 40
  and 48 px, from the heading's own top margin, and stands as much lower
  under the hero of a News item's page, of a Health Content page and of `/pages/{slug}`; #380 takes it
  up outside Feature 012 (#368 comment 7028435491, item 1; the note from #371).
- **Under forced colours** (Windows High Contrast)
  `/contact`'s route cards and its filled "แจ้งเรื่องออนไลน์" pill lose their outlines, while their
  labels and arrows stay links; #383 takes them up outside Feature 012 (#371 comment 7031308188;
  #369 comment 7037025716, C1). `/health`'s and `/about`'s cards behave as `/services`' since
  Feature 014 (#420; spec #417 "Accessibility").
- **A date** that `DateText` shows can break between its month and its year where a line ends, as
  on the demo's MOIT 2 at 375 px ("9 พ.ย." / "2569"); #409 takes it up for every page outside
  Feature 013 (#395 comment 7079177230, item 1).
- **A focus ring while tabbing forward** can end 1 to 7 px below the window's lower edge, as on a
  MOIT's page and on `/health/reports`: the browser scrolls until the element's box meets the edge,
  and the site sets no bottom scroll padding; #411 takes it up for the whole site outside Feature
  013 (#396 comment 7081797338, item 2).
- **The label over a heading** draws its slashes in CSS (`SectionHeading`),
  and assistive technology reads them with the label, as "/ค้นหา/" on `/search`
  and "/ขออภัย/" on the 404 page; an issue opened after Feature 015's release takes it up across the
  site (#433 comment 7123324643).
- **A gallery in a News body** does not fold, among its text or under "ภาพเพิ่มเติม", and EmDash's Edit mode shows it as a placeholder
  (§9.3).
- **A focal point or alt text** set in the media library after staff picked a picture may not
  reach it until they pick the picture again (`05` §5.1).

## 11. Accessibility and QA

- Semantic landmarks (`header`, `nav`, `main`, `footer`), a heading hierarchy, and a logical
  reading and tab order.
- Every link and button shows its focus: a 3 px `brand-primary` ring, `accent-warm` on dark
  surfaces. No keyboard trap.
- Pages work without client JavaScript. The menu, the MOIT page's Requirements and an
  Activity's folded photos are native disclosures that name their state. The site's three scripts
  add to what works without them: the Homepage's submit state to a search that submits without it
  (§8.1), the Feedback page's copy button to a Reference number that stays selectable text
  (§9.12), and the lightbox to pictures whose links open their files (§9.13).
- Touch targets of about 44×44 CSS px, with room between them. The chips and every link and button of the Contact Summary on the Homepage are 44 px high or more
  (§8.8, §8.11; `public-homepage.spec.ts`), and the header's search link and menu button and every link of the menu's panel and the footer are 44 px or
  more (§7.4).
- Contrast: WCAG 2.2 AA (§3.2).
- An informative image has alt text, a decorative one empty alt. A card's or the Featured picture
  is decorative, as its title names the link. An icon-only button has a name, and the search input
  a label.
- No autoplay of media or of a carousel, and no motion that carries meaning. Nothing moves by
  itself for longer than five seconds, and the Homepage's motion stops with the visitor's
  reduced-motion setting (§8.12).
- The public suites check each template at 1,440 and 320 px with axe (WCAG 2.2 AA tags), focus on
  every stop and no sideways scrolling at 320 px, and at 375 px where a spec names it
  (CODING_STANDARDS "Tests"). There are no pixel tests: the look is the Product Owner's review of
  each pull request's screenshots at 1,440, 375 and 320 px, and for the Homepage, the shell and
  Feature 009's to Feature 013's pages at 1,024 and 768 px too (§6).

## 12. Developer and agent handoff rules

- Before a public UI ticket, read the current `00`–`10`, the spec or ticket, `CLAUDE.md`, this
  document and `src/styles/global.css`. No Figma read is needed.
- Build with Astro SSR and Tailwind CSS v4. EmDash owns content and the Admin. A React island needs
  a demonstrated interactive need.
- Reuse canonical CMS data and routes: no second Homepage database, copied content, page builder
  or mobile-only data.
- Add no UI dependency, CSS framework, private asset, animation engine or new architecture
  silently, and verify a version-specific integration before proposing one.
- Never claim browser or accessibility QA from reading code or pictures: verify the rendered pages
  on the development runtime.
- The Product Owner approves a design change that affects content hierarchy, route scope,
  institutional identity or technical direction, and the change updates this document with the
  code (§1).
- Before amending this document, read `CODING_STANDARDS.md` "Documents": its Citers, History,
  Facts and Amendments rules say what the body, a decision banner and §13's change history each
  hold (#194 retro).

## 13. References and change history

- Product/behavior: `docs/website-modernization-docs/current/04-homepage.md` (v2.8, 2026-12-27);
  `03-sitemap.md` (v2.8, 2026-12-30); staff guidance in `05` §5.1.
- Architecture: `docs/website-modernization-docs/current/10-system-blueprint.md`; `README.md`;
  `CLAUDE.md`.
- Decisions: ADR 0001 (Tailwind CSS v4), ADR 0003 (CMS images in production), ADR 0007 (the
  design's source).
- Feature 006: spec #144 and tickets #145 to #151.
- Feature 009: spec #280 and tickets #281 to #287.
- Feature 010: spec #311 and tickets #312 to #318.
- Feature 011: spec #338 and tickets #339 to #346.
- Feature 012: spec #365 and tickets #366 to #372.
- Feature 018: spec #512 and tickets #513 to #516; ADR 0010.
- Feature 021: spec #692 and its tickets from #693.
- Figma, as history: [Songhealth — Homepage Concept v1](https://www.figma.com/design/Lxdfd1dBgNNO28Rx62zGYO),
  described in `docs/design/homepage-concept-v1.md`.
- Tailwind official: [Astro installation](https://tailwindcss.com/docs/installation/framework-guides/astro),
  [Theme variables](https://tailwindcss.com/docs/theme),
  [State variants](https://tailwindcss.com/docs/hover-focus-and-other-states).
- **v0.1 draft (2026-10-30):** Tailwind-v4-only public styling, the Lucide/no-emoji policy, a token
  proposal from Figma, V1 scope reconciliation, responsive and QA gates.
- **v0.1 clarification (Product Owner):** ITA and Dashboard were deferred from V1, not removed;
  Feature 004 brought ITA into V1.
- **v0.2 recheck (2026-10-30):** the V1/Future State separation, the Tailwind v4 token namespaces
  checked upstream, and the contrast failures of the proposed palette.
- **v0.2 updates:** the icon sizes the Product Owner decided on #105 (2026-10-31); ITA in V1 and
  its page patterns (2026-11-03, Feature 004 #127).
- **v1.0 (2026-11-05, Feature 006 #150):** the design's source is the code with this document (ADR
  0007). It records the tokens and contrast as the code holds them, the Thai keep-together rule, the
  breakpoints, the card crops, the Featured rules, the phone Homepage with its measured heights,
  the post layout, an Activity's photos, a News body's gallery and the known limits. §10's Figma
  cleanup checklist, written for a file that is no longer edited, gave way to the accepted design.
  Before the phone Homepage, at `b52ff09` with the demo dataset of the time, the Homepage measured
  5,864, 9,326 and 9,817 px at 1,440, 375 and 320 px (#146's pull request), and an Activity page
  with twenty photos 7,054 px at 375 px (#148's pull request).

- **v1.1 (2026-11-07, Feature 007 #191):** compact phone/tablet Header B, its icon-only native
  menu, utility targets, unchanged title sizes and setting-dependent title wrapping (§4.1, §7.4,
  §10). Authority: #190 comment 6707205912. Earlier v1.0 citations record Feature 006's adoption;
  current header behavior is §7.4.
- **v1.1 breadcrumb refinement (2026-11-08, Feature 007 #192):** the phone current label's
  single line and ellipsis, with full underlying text, H1 and ancestor hierarchy (§7.5), following
  #190 comment 6707205912. Sitemap §14 and its version citations reflect the same rule.

- **v1.1 shared-card refinement (2026-11-08, Feature 007 #193):** title-named whole-card
  links, the 2 px green hover edge and title underline, and whole-card keyboard focus (§7.3),
  following #190 comment 6707205912. Crops, fallbacks, compact spacing/summary rules and the
  Homepage's four/three Activities across 1024 px remain.
- **v1.1 Quick Access refinement (2026-11-09, Feature 007 #194):** the compact Quick Link card's
  label across the top and arrow on a lower-right row of its own, with the accepted taller cards
  (§7.3): one line of label makes a card 84 px tall where it was 56 px. This replaces the crowding
  limit §10 held from #146 comment 6626919820 item 1, where a label holding a listed word wider
  than the 80 px beside its arrow ran into the arrow below about 342 to 374 px. It follows #190
  comment 6707205912, and `04` §15 records the same rule. From 640 px, and the full cards on
  `/about`, `/health` and `/ita`, remain.
- **v1.1 Thai-title word (2026-11-09, Feature 007 #195):** "ร้องเรียน" joins §4.1's list, which
  had held spec #144's 26 words, following #190 comment 6707205912 (Q22). Matching, characters and
  where the rule applies remain.
- **v1.1 pagination refinement (2026-11-09, Feature 007 #196):** below 640 px the page number's
  centered row above Previous-left and Next-right, in content-sized columns (§7.6), following #190
  comment 6707205912, Pagination B. Below 640 px the pager had been one row where it fit, wrapping
  otherwise; the phone height tradeoff is in #196's pull request. Which links show, their query
  handling and the layout from 640 px remain.
- **v1.1 filter form clear action (2026-11-10, Feature 007 #197):** "ล้างตัวกรอง" as the outlined soft
  secondary pill beside the solid primary (§7.7), following #190 comment 6707205912, FilterForm B.
  It had been an underlined text link. When it shows, where it goes, the GET query and the form's
  wrapping remain.
- **v1.1 Post page empty row (2026-11-10, Feature 007 #198):** a News or Health Content post with
  no body, source or topics leaves out its trailing row and the 2 rem gap before it (§9.1),
  following #190 comment 6707205912, Empty Post page row B. This replaces the limit §10 held from
  #147 comment 6634124888 item 4, where such a post kept an empty row and its gap: 32 px after its
  last part at 320 px, and at 1440 px where the header was taller than the picture, which #198's
  `tests/browser/public-posts.spec.ts` measured on the runtime at `33ecdf0` (#198's pull request).
  The two columns from 1024 px, the 28 rem picture column, the whole picture, "เปิดภาพขนาดเต็ม", the
  sticky picture and an Activity's photos remain.

- **v1.2 (2026-11-11, Feature 008 #240):** the new shell on every page (§7.4): one sticky header
  row with a round search link, a pill for the current item, text that scales from 1,024 px, a
  48 px menu button and full-width menu rows, the skip link under the header, and the `brand-dark`
  footer with the channels as pills. The utility bar, its office label and the header's "ติดต่อเรา"
  are gone. §3.1 gains five colours, the `header` shadow and `--header-offset`; §3.2 the pairs on
  the header's translucent surface. Authority: spec #239 and #239 comments 6786536858 and
  6786631899. The header had been Feature 007's Header B: a `brand-dark` utility bar over a white
  row, a 44 px menu pill, and a 24 px title from 1,024 px. Sticky boxes on other pages moved down by
  the header's height; nothing else on those pages changed.
- **v1.2 Homepage hero and section heading (2026-11-11, Feature 008 #241):** the hero on the deep
  green field (§8.1): the office summary as the headline, the site search, and the Featured item
  as a tilted white card with its whole picture, "เรื่องเด่น" with its date, and its title. It
  replaces the `brand-dark` Featured hero with the item's title at H1 size, its lead and two
  buttons, the band with the site title and tagline that stood in for it, and the Homepage's Search
  section. The Homepage section heading (§8) replaces the eyebrow, H2 and lead: the Frequently Used
  Services, Health Information and Activities take their lists' names and a "ทั้งหมด" link in the
  heading in place of the link under their cards. §3.1 loses `hero-visual-from` and `-to` and
  gains the `deep` and `tile` shadows and three type utilities. Authority: spec #239 "Hero and
  Featured", "Section headings" and "Tokens", and #241 comment 6791096480 (arrow-right on the Homepage, the
  card beside the headline from 640 px, the larger headline's sizes, the heading on every section).
  Which item is Featured, its address, and what each
  section lists remain.
- **v1.2 Homepage Services (2026-11-11, Feature 008 #242):** the Frequently Used Services as white
  cards on the hero's deep field (§8.4): three, two and one to a row, four as two to a row, the
  grid's lower part below the field from 640 px, and a card that turns `brand-primary` under the
  pointer. They replace the shared Service card on a white section, two to a row below 640 px in
  its compact form, which §7.3 and §8.2 no longer list; the Service catalog's card is unchanged.
  The section heading's label is `surface-base` on the deep field. Authority: spec #239
  "Frequently Used Services", the notes on #242, and #242 comment 6797113372 (the white label, the
  focus ring inside the card, a card of 144 px or more). Which Services show, their order and their
  addresses remain.
- **v1.2 Homepage Leadership strip (2026-11-11, Feature 008 #243):** a new Homepage section after
  the Frequently Used Services (§8, §8.5): the first three Leadership in one white strip with a
  compact heading, the first person ringed in `accent-warm`, one row from 1,024 px, the first
  person across the row from 640 px and everyone stacked below. `04` v2.7 lists the section (§3,
  §6.1). Authority: spec #239 "Leadership strip", the note on #243 (comment 6798581211) and #243 comment
  6809325869 (the compact heading, the ring alone). The
  Leadership page and its order remain.
- **v1.2 Homepage Latest News (2026-11-12, Feature 008 #244):** Latest News is a section of its own
  (§8, §8.6): the five newest News after the Featured item, the newest as a large picture card
  with its date and title over a gradient, then four small cards, compact rows below 640 px; the
  `deep-visual` for a large card without a picture. The Current Announcements become the next
  section under their own heading, their rows unchanged until #245. Authority: spec #239 "Latest
  News", the notes on #244 (comments 6791841635 and 6809555807) and #244 comment 6809892992 (the
  date on the large card, the deep green visual, the 4:3 picture in a compact row, the
  Announcements' section) and comment 6810203896 (a tile with a 24 px icon on a visual). Which News show, their order and their addresses remain.
- **v1.2 Homepage Current Announcements (2026-11-12, Feature 008 #245):** the Current Announcements
  are four dated rows in a `surface-soft` band (§8, §8.7): a date tile, the category badge in its
  own colour, the title, the status line after a dot and an arrow, beside a heading with its lead
  and a solid link that stay in view from 1,024 px. `SectionListLink` holds a section's link to its
  list. Authority: spec #239 "Current Announcements", the notes on #245 and #245 comment
  6812117246 (the band and its glow, the solid link). Which Announcements show, their order and
  their addresses remain; four show where three did.
- **v1.2 Homepage Health Information and Health Service Discovery (2026-11-12, Feature 008
  #246):** Health Information shows a row of Health Topic chips, each a link to the Health Content
  list narrowed to its topic, and its own cards with a picture and the topic as a badge, compact
  rows below 640 px (§8.8). Health Service Discovery is a rounded green band with the directory's
  counts and form (§8.9), and the Homepage's two forms show a spinner after submit, the site's one
  script (§8.9, §11). Authority: spec #239 "Health Information", "Health Service Discovery" and
  "Motion and loading", the notes on #246 and #246 comment 6816725778 (the heading with its icon
  tile, "พื้นที่", both forms). Which Health Content shows, the form's parameters and each
  address remain.
- **v1.2 Homepage Activities, Quick Access and Contact Summary (2026-11-12, Feature 008 #247):**
  the Activities are the latest five at every width, as picture tiles with the date and the title
  over a gradient, one large beside four small (§8.10). The Contact Summary is one green card
  under "ติดต่อสำนักงาน" with the telephone large, without the map stand-in and the office
  summary, and Quick Access has the Homepage's card surface and hides with the demo dataset's
  empty menu (§8.11). One function decides the space between sections (§8). The `telephone` size
  joins the tokens, and `contact-visual-from` and `-to` leave them (§3.1). `04` v2.7 now states the
  five Activities and the Contact Summary without a stand-in (§10, §11, §15). Authority: spec #239
  "Activities", "Quick Access" and "Contact Summary", the notes on #247 and #247 comments
  6820010972, 6820125241 and 6820174924. Which Activities show, their order, Office Contact's
  source and each address remain.
- **v1.2 Service icons (2026-11-12, Feature 008 #248):** a Service card shows the icon staff chose
  for the Service from a fixed set of 18, each offered by a Thai name for its picture, on the
  Homepage and in the Service catalog; without a choice it shows `hand-heart`, which until now
  every Service card showed (§5, §8.4). Authority: spec #239 "Frequently Used Services", #239
  comment 6786631899 (the field goes ahead), the note on #248 and #248 comment 6826430670 (the set
  and its names). The cards' layout, colours and link remain.
- **v1.2 Homepage motion (2026-11-12, Feature 008 #249):** the hero's parts enter one after
  another as the page opens, each section's parts reveal as they come into the window where the
  browser has scroll-driven animation, and a loading picture's box shimmers for under five
  seconds; the decorations stand still, and with reduced motion preferred, and on paper, the
  page stands still and whole (§8.12). Authority: spec #239 "Motion and loading", #239 comment
  6786631899 (the prototype's motion), the notes on #249 and #249 comment 6838503280 (no
  decoration that moves without end, which pictures shimmer, the suites' reduced motion). The page's content, layout and heights remain.
- **v1.2 direction, measures and limits (2026-11-13, Feature 008 #250):** §2 states the redesign's
  direction and its sources. It had read "Modern Local Health Civic", with "Evolve Concept v1; add
  no new style", after the Product Owner's "เราควรต่อยอดจาก Concept v1 ไม่ใช่การสร้างรูปแบบใหม่แบบนี้"
  (spec #144), and "Neutral surfaces first; health green is a meaningful accent, not an all-green
  interface". §4 names the sizes beyond the scale, §6 what each breakpoint changes on the Homepage
  and the two further widths it is measured at, and §10 what the Product Owner picked for Feature
  008 and the motion's limits. §8.2's heights are measured at the integration head `94b8621` and
  equal #247's at `1faa861`; the phone Homepage the Product Owner had accepted for Feature 006 was
  5,771 px at 375 px with that prototype's data (spec #144). The Feature 008 banner names the
  tickets. `04` v2.7 and `03` v2.7 now place "ค้นหา" in the header and "ติดต่อเรา" in the footer
  (`04` §4, `03` §2). Authority: spec #239 "Documents" and "Decisions the Product Owner made",
  #239 comments 6786536858 and 6786631899, and the notes on #250. No page changed.

- **v1.3 list heading on the deep field (2026-11-13, Feature 009 #281):** `/news` opens on the deep
  green field (§7.8): its breadcrumb in white, the label "ข่าวสาร", the H1 "ข่าวประชาสัมพันธ์" in the
  section title's type, its lead, and a white pill link "ข่าวสุขภาพ"; its cards, empty states and
  pager start over the field's lower edge, and the heading rises in as the page opens (§8.12). It
  replaces the page heading on the page's colour, with the H1 "ข่าวสาร" and the text link
  "ดูเฉพาะข่าวสุขภาพ", under the shell's breadcrumb. `DeepField` takes the place of
  `HomeDeepField` and serves both fields, and §2, §3, §3.2, §5, §6, §7.1 and §7.5 name the list
  heading. Authority: spec #280 "The field under a heading", "List heading" and "Motion", and #281
  comment 6846855734 (the link at the heading's upper right from 640 px, as the prototype has it)
  and comment 6847783611 (a card's ring over the field waits for the cards; no `surface-soft` glow).
  What the page lists, its order, its cards, its empty states' messages, its pager, its head and
  its addresses remain, and so does every other page.
- **v1.3 list heading on Health News and Health Content (2026-11-13, Feature 009 #282):** Health
  News and the Health Content list open on the deep field as `/news` does (§7.8), under the labels
  "ข่าวสาร" and "สุขภาพ", each with the `heart-pulse` icon and no link, and their filter form is the
  first block over the field's lower edge, before the cards or the empty state and the pager (§7.7).
  They replace `PageHeading` on the page's colour under the shell's breadcrumb. Their H1s, leads,
  heads, forms, cards, empty states' messages, pagers and addresses remain. §2, §3.2, §4, §7.7, §7.8,
  §8.12 and §10 name the two lists. Authority: spec #280 "List heading" and "What follows a list's
  heading".
- **v1.3 the lists' card (2026-11-13, Feature 009 #283):** the cards of `/news`, Health News and
  Health Content are the Homepage's small News card (§7.3): a 16:9 picture from 640 px and a row
  with a 120 px picture at 4:3 below, the date with a dot and the label on one line from 640 px
  and the label under the date below, the title in
  three lines at most and from 640 px the summary in two, the list's icon on a missing picture's
  visual, the Homepage's hover in place of #193's ring and green underlined title, a reveal and a
  shimmer (§8.12), and a focus ring with a white band, `focus-ring-banded` (§3). `ContentCard`
  takes `HomeNewsCard`'s place on the Homepage, with `kind="home"`, and the Homepage's cards show
  as before. The crop was 16:10, the label came before the date, the summary showed three lines at
  every width and the visual was a plain `surface-soft` box. What each list reads, its order, its
  page size, its whole-card link and its addresses remain. Authority: spec #280 "The cards",
  "Motion" and decisions 4, 10 and 15, #283 comment 6854670042 (the ring's band) and #283 comment
  6855983271 (the label under the date below 640 px).
- **v1.3 the lists' large card (2026-11-14, Feature 009 #284):** on a first page of `/news`, Health
  News or Health Content that no Health Topic narrows, the newest item is the Homepage's large
  card (§7.3), with its label in an outlined pill filled `brand-dark` at 40 % beside the date and
  from 640 px its summary,
  laid out by the number of items: across the row with one, two columns wide with two, and two
  columns wide and two rows high beside the next two with three or more, from 1,024 px. The first
  page had shown the small cards alone. A later page, a narrowed list, what each list reads, its
  order and its page size remain. `ContentCard`'s pictures, on the lists and in Latest News,
  take no placeholder, so they crop around a focal point, which EmDash's placeholder had dropped
  (the other cards: #298). Authority: spec #280 "The cards", "The first page" and decisions 2 and
  11, #283 comment 6854670042 (the ring's band), #284 comment 6870867641 (the pill's fill, the
  placeholder).
- **v1.3 a post's Health Topics and an Activity's photos (2026-11-14, Feature 009 #286):** a News
  or Health Content post's Health Topics are the Homepage's chips (`TopicChip`, shared with Health
  Information) at 44 px high, in place of `surface-soft` pills with `brand-dark` words underlined
  under the pointer; an Activity's photos open under the Homepage's section heading, the
  gradient tile with `images`, the label "กิจกรรม" and the H2 "ภาพกิจกรรม" in `section-title`,
  48 px under the columns and 64 px from 640 px, in place of an H3-size heading 2 rem under them
  (§9.1, §9.2). Where the chips link, the photos' fold and every word remain. Authority: spec #280
  "Post page: the text" and decisions 8 and 9, #286 comment 6876267675 (the chip's sizes, the
  heading's space above the photos).
- **v1.3 the Post page on the deep field (2026-11-14, Feature 009 #285):** a News, Activity or
  Health Content post opens on the deep field (`DeepField` with `kind="post"`): its breadcrumb in
  white, a row of "เผยแพร่" and the date in an `accent-warm` pill beside a News item's category in an
  outlined pill, the title, the summary and Health Content's review date in `surface-base`; its
  picture is in a white frame that starts on the field and stays in view from 1,024 px, and over
  the field's lower edge below; its text lies on the page's colour, 32 px under the field below
  1,024 px and 40 px from it, or 32 px under the frame below 1,024 px; the header rises in and the
  frame after it (§9.1, §8.12). The date and the category came after and before the title in
  secondary text on the page's colour, the shell showed the breadcrumb, the picture had no frame,
  and below 1,024 px an Activity's details card came before the picture. The two columns, the
  frame in view while the text scrolls, "เปิดภาพขนาดเต็ม" at every width, no empty row after a post
  without text and every word remain. Authority: spec #280 "Post page: the header", "Post page: the
  picture", "Post page: the text", "Motion" and decisions 6, 7 and 16, #285 comment 6877659654 (the
  details card after the frame, the text under the frame).
- **v1.3 documents, measures and limits (2026-11-15, Feature 009 #287):** the Status line and the
  Feature 009 banner name every ticket and the acceptance due on #280. §2 names the lists and the
  Post page as built, where it had said "so far" and that every other page kept the design of §7
  and §9; §4 says that the publication date and the category lead the title on the News cards and a Post
  page, where it had them below the title; §6 says what each breakpoint changes on the lists and the
  Post page; §7.1 names `ContentCardGrid` and `DeepField`; §3.1 names the Post page's pills and
  the breadcrumb's separators on the field. §3.2, §7.3, §7.8, §9.1 and §9.2 hold the heights and
  the contrast read at the integration head `fb11b3e`, where they had held each ticket's own
  commit: §7.8's at `3fe6f6b` and `fcbba51`, the card's ring at `5fb6b4a`, the large card's text
  and ring at `f4ba6fb`, whose readings the new ones equal, and §9.2's Activity with twenty photos,
  2,263 px at 375 px at #286's head and 2,259 px now. §3.2 gains a row for the Post page's field
  and the large card without a picture. §9.2 says that a focal point does not reach an Activity's
  photos, where it had said the crop went around one (§7.3; #284 comment 6870867641, item 2; #298). §10 lists what the Product Owner picked for Feature 009,
  with each decision's source, and two kept limits. Authority: spec #280 "Documents" and
  "Decisions the Product Owner made", the decisions on #281 to #286, and the notes on #287. No page
  changed.
- **v1.3 a focal point on every cropped picture (2026-11-15, #298):** every picture a public page
  crops keeps its focal point in view: an Activity's card, its photos and its Homepage tile, a
  Health Content card on the Homepage and a person's portrait in the Leadership strip and on a
  personnel card, as the News cards and the lists' large card already did. Those six had cropped
  on the picture's middle, or a portrait's top, whatever the focal point, because EmDash's
  placeholder dropped it; they now take no placeholder. Without a focal point each crops as
  before, a portrait from its top (§7.3, §8.5, §8.6, §8.8, §8.10, §9.2). No box, size or layout
  changed, and nothing a page showed is gone: the placeholder never showed
  (`docs/agents/emdash-1.1.0.md` "Media"). `05` §5.1 tells staff how a person's picture crops
  (v2.10). Authority: #298 comment 6892189972, decision 1 (no placeholder in our code, no
  dependency upgrade) and decision 2 (a portrait follows its focal point), and #298 comment 6893006429
  (the sentence for staff in `05`).
- **v1.4 documents, measures and limits (2026-11-17, Feature 010 #318):** the Status line names
  the acceptance due on #311. §10 lists what the Product Owner picked for Feature 010 and decided
  on #312 to #317, with each decision's source, and six kept limits in five bullets: a place name's ellipsis on
  a small Activity card, the large card's layouts at one and four items, the second list card's
  ring at 1,024 px (#322), a download on two lines, the H1's lone last word on the field and the
  22 px "ติดต่อเรา" link. §6 and §11 name Feature 010's pages among those measured and captured at
  1,024 and 768 px, and §3.1's `divider` row says that the rule in a Document's card is
  `border-default` (§9.5). The readings in §3.2, §7.3, §7.8, §8.7, §9.4 and §9.5, each taken at its
  ticket's commit, were read again at the integration head `47fc28a` and are the same, but for
  §9.5's readings on two demo Documents the round did not read, a health topic's link and
  "ฉบับปัจจุบัน", and for three focus-ring readings this round read lower than their sections had them: §7.3 now
  gives the large card's 4.06:1 at 1,024 px beside the small cards' 5.09:1, and the second card's
  2.97:1 as 24 px of covered ring, where it said blended pixels; §9.4 gives the breadcrumb's second
  link 6.01:1 (`docs/evidence/318-activities-announcements-documents-evidence-round.md`). §8.12 already named
  the five pages that move. Authority: spec #311 "Documents" and "Decisions the Product Owner
  made", the decisions on #312 to #317, the notes on #318, and #318 comment 6935876072. No page
  changed.
- **v1.4 a Document's page (2026-11-16, Feature 010 #317):** a Document's page opens on the
  deep field with the Post page's header (§9.1, §9.5): its type in the outlined white pill and a
  superseded or expired status in the `accent-warm` pill above the H1, and the summary in white
  with staff's line breaks, where the title was `brand-dark` and the summary `text-secondary` on
  the page's colour. One white card over the field's edge holds first the file, the tile with the
  file's type, the H2 "ไฟล์เอกสาร" with the type and size, and the download "ดาวน์โหลดเอกสาร" in the
  Document row's pill, at the card's right from `sm` and across it below, 52 px high from `sm`,
  where the H2 and the download followed the details and the successor's note; or the H2 and the
  unavailable notice. A rule and the details follow in the card, and the successor's note after
  it. `FileTile` and `FileDownloadLink` come out of the Document row (§7.1), `PostHeader` takes
  `attention`, and the tile's `accent-warm` type joins the page (§3.1, §3.2). §2 and §8.12 name
  the page. Authority: spec #311 "An Announcement's page and a Document's page: the header", "The
  card over the field's edge", decisions 8, 9 and 15, and #311 comment 6895825492.
- **v1.4 an Announcement's page (2026-11-16, Feature 010 #316):** an Announcement's page opens on
  the deep field with the Post page's header (§9.1, §9.4): "เผยแพร่" and the publication date in
  the `accent-warm` pill and the type in the outlined white pill above the H1, where the date was a
  line under the title and the title `brand-dark` on the page's colour. Its details lie in one white
  card over the field's lower edge with the `deep` shadow, the status as the list's dotted label,
  where a closed one was `accent-warm` (§3.1, §3.2, §8.7); an Announcement with no details row has
  no card and a field as high as its header (#316 comment 6912742335). "เอกสารที่เกี่ยวข้อง" takes
  the Homepage's section heading with the label "เอกสารเผยแพร่" and the Document rows with their
  downloads, titles H3 (§7.3). `CardOverField` is new and `RelatedDocuments` takes `downloads`
  (§7.1). §2 and §8.12 name the page. Authority: spec #311 "An Announcement's page and a
  Document's page: the header", "The card over the field's edge", decisions 9, 10 and 15, and
  #311 comment 6895825492.
- **v1.4 the Document row on `/documents` (2026-11-16, Feature 010 #315):** `/documents` shows
  the Document row with its download (§7.3), `DocumentDownloadRow`, in place of the earlier row:
  the file's tile with `file-text` and the file's type, the facts line, a superseded or expired
  Document's attention label on its own line, the title as an H2 linking to its page, from `sm`
  the summary, and the download pill, or "ไฟล์ไม่พร้อมให้บริการ" without a link; the file's type
  and size no longer show as a line of text without a link. No link covers the row: the title and
  the download are its two links. The download sits beside the text from `lg` and under it below
  (§6), and the rows are 14 px apart and reveal as they come into the window (§7.8, §8.12). The
  file's type on its tile is the second measured `accent-warm` exception on a gradient tile
  (§3.1, §3.2), and the tile's `file-text` joins §5. Every other page that lists Documents keeps
  `DocumentRow` (§7.1). §2 names the row. Authority: spec #311 "The Document repository",
  decisions 2, 8, 16 and 17, #311 comment 6895825492, and #315 comment 6908747140.
- **v1.4 the Announcements list's rows (2026-11-16, Feature 010 #314):** `/announcements` shows
  the Homepage's Announcement row in place of its earlier row (§8.7): the date tile, the type's
  badge in its colour, the title as an H2 in two lines at most, the status after a dot and from
  `sm` the round arrow, one link over the row, 14 px apart, with the row's hover and its reveal;
  a closed Announcement's tile and label are `status-closed` with `text-primary`, the first time
  a page shows that token (§3.1, §3.2), and the first row's ring takes `focus-ring-banded` over
  the field (§7.8). The type and date no longer show as a line of facts above the title, and the
  closed label is no longer `accent-warm` on the list. `AnnouncementRow` is now the Homepage's
  row, shared by both pages, and `HomeAnnouncementRow` is gone. §2 and §8.12 name the list's
  rows. The Homepage's Current Announcements are unchanged. Authority: spec #311 "The
  Announcements list", decisions 7 and 13, and #311 comment 6895825492.
- **v1.4 the Activities list's cards (2026-11-16, Feature 010 #313):** `/activities` shows the
  list card in place of the Activity card (§7.3): on a first page the newest Activity large, laid
  out by the count as on `/news`, and on a later page even cards; each card's line is the date the
  list orders by, a dot and the Activity's place, the date alone without one, the line held to
  two lines from `sm` and the place to one below, and to one line in the large card's pill, each cut with an
  ellipsis, where a News label is never cut; the `heart` icon on a missing picture's visual; the
  crop 16:9 from `sm` and 4:3 below, where it was 16:9 at every width; the list card's hover, reveal
  and shimmer in place of the ring and the green underlined title (§7.3, §7.8, §8.12). The card
  no longer says "กิจกรรม" before its date. `ListCardGrid` holds the grid for both lists, and
  `ActivityCard` and the tokens `activity-visual-from` and `-to`, its fill without a picture, are
  gone (§3.1, §7.1). §2 names the Activities list's cards. An Activity's page and its photos keep
  their look. Authority: spec #311 "The Activities list", decisions 6 and 12, and #311 comment
  6895825492.
- **v1.4 the list heading on three more lists (2026-11-15, Feature 010 #312):** `/activities`,
  `/announcements` and `/documents` open on the deep field with the list heading (§7.8): the
  labels "ภาพกิจกรรม", "แจ้งให้ทราบ" and "เข้าถึงข้อมูล" and the icons `heart`, `file-text` and
  `folder-open` are new, and the H1s, the leads, the titles in the head, the menu and the
  breadcrumbs stay. What follows the heading lies over the field's edge: on `/documents` the filter
  form first (§7.7), then today's cards or rows, empty states and pager, which keep their look until
  #313 to #315; the Activity card's link takes `focus-ring-banded` where its first row lies over
  the field (§7.3, §7.8). §2, §4, §5, §7.7, §7.8 and §8.12 name the three lists, and the Status
  line and a Feature 010 banner name the feature. Authority: spec #311
  "Decisions", 3, 4 and 5, and #311 comment 6895825492.
- **v1.5 the list heading on four more lists (2026-11-17, Feature 011 #339):** `/health`, `/health/reports`, `/services` and `/health-services` open on the deep field
  with the list heading (§7.8): the labels "สุขภาพ", "บริการ" and "หน่วยบริการ" and the icons
  `heart-pulse`, `file-chart-column`, `users` and `hospital` are new to these pages, and the H1s,
  the leads, the titles in the head, the menu and the breadcrumbs stay. `ListHeading` takes links
  under the lead, `/services`' two related links, white and underlined with a 16 px `arrow-right`.
  What follows lies over the field's edge: on `/services` and `/health-services` the filter form
  first (§7.7), then today's cards or rows, empty states and pager, which keep their look until
  #340 to #342. `/health` shows its two destinations as the Homepage's Quick Access tiles
  (`HomeQuickLink kind="list"`, an H2 label and the lists' banded ring; the Homepage's tiles
  unchanged), two to a row at every width (§7.3, §8.11). §2, §7.3, §7.8, §8.11 and §8.12 name the
  pages, and the Status line and a Feature 011 banner name the feature. Authority: spec #338
  "Decisions", 2, 5, 6, 13 and 15, #338 comment 6941491587, and #339 comment 6941979791.
- **v1.5 the Service catalog's cards (2026-11-17, Feature 011 #340):** `/services` shows the
  Homepage's Frequently Used Service card, shared (`HomeServiceCard kind="list"`): the name an H2,
  the `card` shadow at rest and `deep` under the pointer, in a plain grid of three from `lg`, two
  from `sm` and one below at any count, each card revealed as it comes into the window. The
  catalog's own card, `ServiceCard`, and its 2 px ring hover are gone. The summary takes
  `text-secondary-on-soft` on the Homepage too, the one change there. §2, §3.1, §7.1, §7.3, §7.8,
  §8.4 and §8.12 name it. Authority: spec #338 "The Service catalog" and decisions 13, 15, 20 and
  21, and #338 comment 6941491587.
- **v1.5 the Health Service row (2026-11-18, Feature 011 #341):** `/health-services` shows the
  Health Service row with its map (`HealthServiceMapRow`): the Document row's white row and tile,
  with `hospital`; the facts line, the attention label on its own line, the name an H2 in
  `text-primary`, the official name and the address in two lines at most at every width; and
  "เปิดแผนที่", semibold with a 20 px `map-pin`, named with the Health Service's shown name, placed
  as the Document row's download. No link covers the row; each row reveals as it comes into the
  window. A Service's page keeps `HealthServiceRow` until #344. §2, §5, §6, §7.1, §7.3, §7.8 and
  §8.12 name it. Authority: spec #338 "The Health Service Directory" and decisions 12, 13 and 16,
  #338 comment 6941491587, and #341 comment 6966593423.
- **v1.5 the Health Report row (2026-11-18, Feature 011 #342):** `/health/reports` shows the
  Health Report row (`HealthReportRow`): the Announcement row without its badge, with a tile of the
  file tile's size and gradient holding `file-chart-column` and the fiscal year in `accent-warm`
  (the icon alone without one); the facts line, the title an H2 in two lines at most, from `sm` the
  summary and the round arrow, and the reporting period. One link named by the title covers the
  row, with the lists' banded ring; a report row has no download. Under the pointer the title
  turns `brand-primary`, and with motion allowed the row moves 10 px with the `deep` shadow; each
  row reveals as it comes into the window. §2, §3.1, §3.2, §5, §6, §7.1, §7.3, §7.8 and §8.12 name
  it, and `CODING_STANDARDS.md` "Public pages" the tile's measured `accent-warm`. Authority: spec #338
  "The Health Reports list" and decisions 1 and 12, and #338 comment 6941491587.
- **v1.5 a Health Report's page (2026-11-18, Feature 011 #343):** a Health Report's page opens on
  the deep field with the Post page's header (§9.1, §9.6): "วันที่รายงาน" and its report date in
  the `accent-warm` pill only when it has one, its Report Type in the outlined white pill, the H1
  and the summary. One white card over the field's edge holds first its report Document as a
  Document's page holds its file (`FileBlock`, shared with §9.5): the tile, the H2 "เอกสารรายงาน",
  the Document's title linking to its page, the type and size and the download; or, when the
  Document is unpublished or its file cannot be served, the H2 and "เอกสารรายงานไม่พร้อม
  ให้บริการ". Then the rule and the details. Before, a report whose Document's file could not be
  served showed the Document's row with "ไฟล์ไม่พร้อมให้บริการ". `DocumentDownload.astro`, which
  served this page alone, is removed (#334). `PostHeader`'s date pill takes its words
  (`dateWords`). §2, §3.1, §3.2, §7.1, §7.3, §8.12, §9.1, §9.5 and §9.6 name it. Authority: spec #338 "The three pages: the
  header", "The card over the field's edge" and decisions 4, 8 and 9, and #338 comment
  6941491587.
- **v1.5 a Service's page (2026-11-18, Feature 011 #344):** a Service's page opens on the deep
  field with the Post page's header (§9.1, §9.7): an outlined pill for each Service Category, as
  text, the H1 and the summary, with no icon. One white card over the field's edge holds its
  details and its external link with the leaving note, and a Service with neither has no card.
  The guidance follows on the page's colour with its H2s, then "เอกสารที่เกี่ยวข้อง" with each
  Document's download as an Announcement's page has it (§9.4), and "หน่วยบริการสุขภาพที่ให้บริการนี้"
  under the Homepage's section heading with the directory's rows, names H3, still by name.
  `PostHeader` takes a list of outlined pills, and `HealthServiceRow`, which this page alone used,
  is removed. §2, §7.1, §7.3, §8.12, §9.1, §9.4 and §9.7 name it. Authority: spec #338 "The three
  pages: the header", "The card over the field's edge" and decisions 3, 8 and 10, #338 comment
  6941491587, and #344 comment 6979384685.
- **v1.5 a Health Service's page (2026-11-18, Feature 011 #345):** a Health Service's page opens
  on the deep field with the Post page's header (§9.1, §9.8): its Facility Type in an outlined
  pill and, only when it is temporarily closed or inactive, its status in the `accent-warm` pill,
  the H1, and its official name under it when the display name differs, which leaves the card.
  One white card over the field's edge holds first its location (the address with "เปิดแผนที่"
  named with the Health Service, the opening hours, the public contact), then a rule and its
  details, and a Health Service with neither has no card. "บริการที่ให้" follows under the
  Homepage's section heading with the catalog's Service cards, names H3, two to a row from `sm`,
  in place of a list of links (`HomeServiceCard kind="section"`), whose card titles keep their
  compound words whole where the links' labels did not (§4.1). §2, §4.1, §7.1, §7.3, §8.4, §8.12,
  §9.1 and §9.8 name it. Authority: spec #338 "The three pages: the header", "The card over the
  field's edge" and decisions 8, 11, 13, 18 and 21, #338 comment 6941491587, and #341 comment
  6966593423 (the map's pill).
- **v1.5 documents, measures and limits (2026-11-19, Feature 011 #346):** the Status line names
  the acceptance due on #338. §10 lists what the Product Owner picked for Feature 011 and decided
  on #339 to #345, with each decision's source, and adds four kept limits: the Homepage's Service
  card's focus ring at its corners over the field, the external link's ↗ on a line of its own in
  a Service's card, a facts line's dot at a line's end (#353), and two shared details of a Health
  Service's page; its limits on the H1's lone last word and the 22 px "ติดต่อเรา" link now name
  Feature 011's pages. §8.12 names `/health`'s tiles among the parts that reveal, and §6 and §11
  name Feature 011's pages among those measured and captured at 1,024 and 768 px. The readings Feature 011's tickets recorded in §3.2, §7.3, §7.8,
  §8.4 and §9.6 to §9.8 were read again at the integration head `9f31dc0` and are the same
  (`docs/evidence/346-health-reports-services-health-services-evidence-round.md`). Authority: spec
  #338 "Documents" and "Decisions the Product Owner made", the decisions on #339 to #345, the notes
  on #346, and #346 comment 6997998925. No page changed.
- **v1.6 the About Document pages (2026-11-19, Feature 012 #366):** `/about/policies`,
  `/about/plans` and `/about/results` open on the deep field with the list heading (§7.8): the
  label "เกี่ยวกับเรา" and the icons `scroll-text`, `clipboard-list` and `chart-column` are new to
  these pages, and the H1s, the leads, the titles in the head and the breadcrumbs stay. Over the
  field's edge they show the Document repository's rows with their downloads
  (`DocumentDownloadRow`, titles H2, 14 px apart, each revealed as it comes into the window), the
  pager 32 px under them, and the type's empty state or a page past the last with its way back;
  there is no filter form. The About Document page's `PageHeading` and `DocumentRow` go from
  these pages; `DocumentRow` stays for a Basic Page's related Documents. §2, §7.1, §7.3, §7.8 and
  §8.12 name the pages, and the Status line and a Feature 012 banner name the feature. Authority:
  spec #365 "The About Document pages", "Motion" and decisions 4 and 5, and #365 comment
  7000119315.
- **v1.6 the Leadership page (2026-11-19, Feature 012 #367):** `/about/leadership` opens on the
  deep field with the list heading (§7.8): the label "บุคลากร" and the icon `user-round` are new to
  the page, and the H1, the lead, the title in the head, the breadcrumb and the empty state's words
  stay. Over the field's edge the first leader by Leadership order takes a featured card across the
  row and the others follow in white cards, three to a row from `lg`, two from `sm` and one below
  (`LeaderCard`, §7.3), each revealed as it comes into the window; with none the empty state lies
  over the edge. The Homepage Leadership strip's ringed circle becomes `PersonPicture`, which the
  strip and the cards share, each at its own size, gap and ring (§8.5); the strip's look is
  unchanged. The Leadership page's `PageHeading` and `PersonCard` go from it; `PersonCard` stays on
  `/about/personnel` until #370. §2, §3.1 (`accent-warm`), §7.1, §7.3, §7.8, §8.5 and §8.12 name the
  page. Authority: spec #365 "Leadership", "Motion" and decisions 4, 8, 9 and 11, and #365 comment
  7000119315.
- **v1.6 the Personnel page (2026-11-19, Feature 012 #370):** `/about/personnel` opens on the deep
  field with the list heading (§7.8): the label "เกี่ยวกับเรา" and the icon `users-round` are new to
  the page, and the H1, the lead, the units' headings, "ไม่ระบุหน่วยงาน", the title in the head,
  the breadcrumb and the empty state's words stay. Over the field's edge each organizational unit
  takes a white panel, its head a `surface-soft` tile beside the unit's H2 over a rule, its people
  inside as compact rows, three to a row from `lg`, two from `sm` and one below (`UnitPanel`,
  §7.3), each panel revealed as it comes into the window; with no one the empty state lies over
  the edge. `PersonPicture` takes a third size, 52 px and 60 px from `sm` with a 2 px gap, for the
  rows (§8.5). The page's `PageHeading` and `PersonCard`, which has no page left, go. §2, §7.1,
  §7.3, §7.8, §8.5 and §8.12 name the page. Authority: spec #365 "Personnel", "Motion" and
  decisions 4, 8, 9 and 12, and #365 comment 7000119315.
- **v1.6 a Basic Page (2026-11-20, Feature 012 #368):** `/pages/{slug}` and `/about/organization`
  open on the deep field with the Post page's header (§9.9): the breadcrumb in white, the title as
  the H1 in the Post page's sizes and the summary, with no pill, tile or frame; the field is a Post
  page's, without a ring. The body follows in the 48 rem text column, then 48 px under it the
  related Documents as Feature 010's section with their downloads (§9.4); a page with its title
  alone ends with its field. The label "เอกสารเผยแพร่" and the downloads are new to a Basic Page;
  the H1, the summary, the breadcrumb, the head's title, the addresses and the reads stay. Every
  Post page's header wraps an unbroken run of characters in its summary, such as a long web
  address, anywhere, where the field clipped it (§9.1; Product Owner, #368 comment 7028435491,
  item 2). `RelatedDocuments` loses the option that chose
  between its two forms, and `DocumentRow`, which has no page left, goes; `/about` takes the new
  related Documents and keeps its heading until #371. §2, §7.1, §7.3, §8.12, §9.4 and §9.9 name
  the page. Authority: spec #365 "A Basic Page", "Motion" and decisions 2, 3 and 9, and #365
  comment 7000119315.
- **v1.6 `/about` (2026-11-20, Feature 012 #371):** `/about` opens on a list's deep field with a
  Basic Page's header (§9.9): the `about` page's title as the H1 and its summary, or the H1
  "เกี่ยวกับเรา" and no lead without the page, the breadcrumb ending at เกี่ยวกับเรา as before. Its
  six sub-pages follow over the field's edge as the Homepage's Quick Access tiles, each label an
  H2, two to a row below `lg` and three from `lg`, each revealed as it comes into the window
  (`HomeQuickLink kind="list"`, §7.3, §8.11), then its body and related Documents. The H2
  "ข้อมูลเกี่ยวกับสำนักงาน" and `/about`'s `QuickLinkCard` go; `QuickLinkCard` stays on the ITA
  landing alone. The tiles' labels, the H1, the summary, the head's title and the breadcrumb stay.
  §2, §7.1, §7.3, §8.11, §8.12 and §9.9 name the page. Authority: spec #365 "`/about`", "Motion"
  and decisions 2, 3, 8 and 10, and #365 comment 7000119315.
- **v1.6 `/contact` (2026-11-20, Feature 012 #369):** `/contact` opens on a list's deep field with
  the list heading under the label "ติดต่อ" (§7.8), and Office Contact's details lie in a white card
  over the field's edge, a row per detail with its icon tile (`OfficeContactDetails`, §9.10); with
  no detail set there is no card and the field ends under the lead (`ListHeading`'s
  `overEdge={false}`). The official channels follow as pills under the Homepage's section heading
  (`share-2`, "ติดต่อ"), "(เว็บไซต์ภายนอก)" leaving their visible text for their accessible names,
  and the two routes as white cards with `ActionLink`'s new `arrow`. The page's `PageHeading`,
  `DetailSection`s and its plain details list go. A telephone number that is not one number is
  plain text at H3 size in `text-primary`, and the buttons are semibold (Product Owner, #369
  comment 7034812318). §2, §7.1, §7.8, §8.12 and §9.10 name the page. Authority: spec #365
  "`/contact`", "Motion" and decisions 4, 8, 9 and 13, and #365 comment 7000119315.
- **v1.6 documents, measures and limits (2026-11-20, Feature 012 #372):** the Status line names
  the acceptance due on #365, and Feature 012's banner names every page of the feature as built,
  in place of the sentences #366 and #367 added to it. §10 lists what the Product Owner picked for
  Feature 012 and decided on #366 to #371, with each decision's source, and adds three kept limits:
  a long unit name beside its tile on `/about/personnel`, a body that opens with a heading (#380),
  and the outlines under forced colours (#383); its limit on the H1's lone last word now names a
  Basic Page. §8.12 gives `/contact`'s motion with the lists', where its heading rises, and §6 and
  §11 name Feature 012's pages among those measured and captured at 1,024 and 768 px. The
  readings Feature 012's tickets recorded in §7.8, §9.9 and §9.10 were read again at the
  integration head `7077100` and are the same
  (`docs/evidence/372-about-contact-basic-page-evidence-round.md`). Authority: spec #365
  "Documents" and "Decisions the Product Owner made", the decisions on #366 to #371, the notes on
  #372, and #372 comment 7043481056. No page changed.
- **v1.7 the ITA landing (2026-11-22, Feature 013 #393):** `/ita` opens on the deep field with the
  list heading (§7.8): the label "ITA" and the icon `shield-check` are new to the page, and the
  H1, the lead, the title in the head, the breadcrumb and the empty state's words stay. Over the
  field's edge each fiscal year that has a published MOIT takes a large white card, three to a row
  from `lg`, two from `sm` and one below, with a gradient tile holding `calendar-check`,
  "ปีงบประมาณ" over the year as an H2, where the earlier card had no heading, and the count with
  its arrow (`ItaYearCard`, §8.3), each revealed as it comes into the window; with none the empty
  state lies over the edge. The landing's `PageHeading` goes, and `QuickLinkCard`, which has no
  page left, goes. The Status line and a Feature 013 banner name the feature, and §2, §3.1
  (`accent-warm`), §7.1, §7.3, §7.8, §8.3 and §8.12 name the page. Authority: spec #392 "The ITA
  landing", "Motion" and decisions 2, 7, 9 and 11, and #392 comment 7075910252.
- **v1.7 a fiscal year's page (2026-11-22, Feature 013 #394):** `/ita/{fiscal-year}` opens on the
  deep field with the list heading, the label "ITA" and `calendar-check` new to it, and the H1,
  the lead, the titles, the facts line's words, the title in the head and the breadcrumb stay. Its MOITs lie over the field's edge as white rows in an
  ordered list, each with "MOIT" over its number on the Document row's gradient tile (`RowTile`,
  which `FileTile` now shares), the title as the row's one link, the facts line and from `sm` an
  arrow (`ItaMoitRow`, §8.3), each revealed as it comes into the window. "MOIT n" moves from the
  badge inside the link onto the tile, and the link carries it for assistive technology alone.
  The year page's `PageHeading` and its one card with divider lines go, and the `divider` token
  loses the year's rows. §2, §3.1 (`accent-warm`, `divider`), §3.2, §7.1, §7.8, §8.3 and §8.12
  name the page. Authority: spec #392 "A fiscal year's page", "Motion" and decisions 2 and 12.
- **v1.7 a MOIT's header (2026-11-22, Feature 013 #395):** `/ita/{slug}` opens on the Post page's
  field with the Post page's header in place of its dark rounded band: the breadcrumb moves from
  above the page onto the field, the fiscal year's title from a line of its own into the outlined
  pill, and the H1 keeps "MOIT n" in `accent-warm`, at H3 size below `sm` and H2 size from `sm`
  (`PostHeader`'s `titlePrefix` and `largest`, which every other page leaves at its default). The H1's
  words, the summary, the counts line's words, the head's title and description and the
  breadcrumb's crumbs stay, and the body keeps its look under the field until #396. With motion
  allowed the header's text rises in. §2, §3.1 (`accent-warm`), §3.2 (the contrast of "MOIT n"), §7.1, §8.3,
  §8.12 and §9.11 name the page. Authority: spec #392 "A MOIT's page: the header", "Motion" and
  decisions 3, 8 and 13.
- **v1.7 a MOIT's body (2026-11-22, Feature 013 #396):** `/ita/{slug}`'s body lies over the
  field's lower edge, as a list's does: the table of contents moves into a white panel with the
  `deep` shadow, opened by "สารบัญ" after the new `list-checks` icon, above the cards below `lg`
  and beside them from `lg`, where its links lose their edge; each Requirement card's number moves
  from the start of its visible title onto the 40 px soft tile that a unit's panel had alone and
  now shares (`SoftTile`, `RequirementCard`), the title turns `text-primary`, the head takes the
  lists' banded focus ring and the body a rule under the head; the Evidence before the first
  Requirement takes a white card; and the neighbour links (`MoitNeighbours`) take a
  `brand-primary` edge under the pointer. The heading's words, "สารบัญ", the counts, the pills and
  the neighbour links' words stay, and the body still shows at once. A MOIT whose Requirements
  hold no Evidence lies over the edge too, and below `sm` a card's chevron is centred on its tile
  (#396 comment 7080124411). The ITA pages' description in §8.3 no longer names the earlier
  prototype's variant. §2, §5, §7.1, §7.3, §8.3 and §9.11 name the page. Authority: spec #392
  "A MOIT's page: the body over the field's edge", "Motion" and decision 13, and #396 comment
  7080124411.
- **v1.7 documents, measures and limits (2026-11-23, Feature 013 #397):** the feature keeps the
  one version step #393 took. The Status line names the acceptance due on #392, and Feature 013's
  banner names the three pages as built, in place of the landing alone. §10 lists what the Product
  Owner picked for Feature 013 and decided on #393, #395, #396 and #397, with each decision's
  source (#412 takes the walkthrough's two changes to the look), and
  adds four kept limits, each with the issue that takes it up outside the feature: the Quick Access
  tile's list form losing its focus band under the pointer (#408), a date split between its month
  and its year (#409), "หน่วยงาน" broken inside the word (#410) and a focus ring below the window
  while tabbing forward (#411). §8.12 names `/ita` and a fiscal year's page among the lists whose
  heading rises, and §6 and §11 name Feature 013's pages among those measured and captured at
  1,024 and 768 px. The readings Feature 013's tickets took were read again at the integration head
  `ed0d0bb`: the landing's (#393), a fiscal year's page's (#394; its "MOIT" in §3.2) and a MOIT's body's and
  focus rings' (§9.11, #396) are the same, and a MOIT's header reads the same or higher with the
  body over the field's edge, which §9.11 now adds to #395's readings
  (`docs/evidence/397-ita-pages-evidence-round.md`). Authority: spec #392 "Documents" and "Decisions the Product
  Owner made", the decisions on #393, #395 and #396, the notes on #397, and #397 comments
  7090321604 and 7091473095. No page changed.
- **v1.8 the light row tile (2026-11-23, Feature 014 #418):** every row that has a tile and holds
  no state shares one light tile (`RowTile`): flat `surface-soft` in place of the `brand-primary`
  to `brand-dark` gradient, at its size and radius as before (68 px with radius 14 below `sm`, 92
  px with radius 18 from `sm`), its first line `brand-primary` and its second `brand-dark`, each
  at its size and weight as before, hidden from assistive technology and unchanged under the
  pointer and under focus. It shows as the Document row's file tile (`FileTile`: `file-text` over
  the type or "ไฟล์") on `/documents`, the About Document pages and an Announcement's, a Service's
  and a Basic Page's related Documents, and in the card on a Document's and a Health Report's
  page; on a MOIT's row ("MOIT" in `brand-dark` over the number in `brand-primary`); on a Health
  Report's row, whose own copy of the tile goes (`file-chart-column` over the fiscal year, or
  the icon alone); and as a Health Service's hospital tile (`hospital` alone). The `accent-warm`
  exceptions on the file tile, a Health Report row's tile and a MOIT row's tile go from §3.2 and
  `CODING_STANDARDS.md`, and the Announcement's date tile keeps its own until #419. A Feature 014
  banner names the feature, and §2, §3.1 (`brand-primary`, `brand-dark`, `surface-soft`,
  `accent-warm`), §3.2, §5, §6, §7.1, §7.3, §8.3 and §9.5 state the light tile, and the readings in
  §3.2, §7.3, §7.8, §9.4, §9.5, §9.6, §9.7 and §9.9 take its "PDF", "ไฟล์" and fiscal year at 10.94:1, read at
  `2d2b027` on `/documents`, `/about/plans`, `/about`, a Document's, a Health Report's, an
  Announcement's and two Services' pages, `/health/reports`, `/ita/2570` and `/health-services`,
  where every other text reads as before (4.97:1 or more; `/about`'s summary 4.85:1 over its
  ring, unchanged). Authority: spec
  #417 "The light row tile" and decisions 1, 3 and 12, and #417 comment 7094711736.
- **v1.8 the light date tile and the white closed tile (2026-11-23, Feature 014 #419):** an
  Announcement's date tile on the Homepage's Current Announcements and on `/announcements` is the
  rows' light tile (`RowTile`) in place of the `brand-primary` to `brand-dark` gradient, whatever
  its status: the day bold in `brand-primary`, the month and year regular at small size in
  `brand-dark` in place of `accent-warm`, at their sizes as before. It stays read by assistive
  technology, as before, since the row says its date nowhere else (Product Owner, 2026-11-23:
  #419 comment 7100237929), so `RowTile` takes an option to be read. A closed Announcement's tile,
  which only `/announcements` shows, is white with a 1 px `border-default` edge inside its size and
  its lines in `text-secondary`, in place of `status-closed` with `text-primary`; its "ปิดแล้ว"
  label keeps `status-closed` with `text-primary`. The last `accent-warm` exception on the
  gradient tile goes from §3.2 and `CODING_STANDARDS.md`; §3.1 (`brand-primary`, `brand-dark`,
  `accent-warm`, `text-secondary`, `surface-soft`, `border-default`, `status-closed`), §3.2, §7.1,
  §7.3 and §8.7 state the two tiles, with the readings at `404bffc`: the day 5.78:1, the month and year
  10.94:1 and a closed tile's lines 4.97:1 on the Homepage and `/announcements` at the five
  widths, where the rows' badges, status labels, dates and titles read as §8.7 records them.
  Authority: spec #417
  "The light row tile", "A closed Announcement's tile" and decisions 1, 3, 12 and 13, #417
  comment 7094711736, and #419 comment 7100237929.
- **v1.8 `/health`'s and `/about`'s cards (2026-11-23, Feature 014 #420):** `/health`'s two
  destinations and `/about`'s six are the Service catalog's cards (`HomeServiceCard kind="list"`,
  with a destination in place of a Service) in place of the Quick Access tile's list form, in
  today's order to today's addresses: each name an H2, its page's heading icon in the tile
  (`DestinationIcon`; `network`, new to the site, for โครงสร้างองค์กร), from `sm` its page's lead as
  the summary, for โครงสร้างองค์กร the published `organization` page's summary and none without it
  (`src/lib/health.ts`, `src/lib/about.ts`, held by `tests/node/public-destinations.test.ts`), the
  catalog's pointer, focus ring and motion. `/health` lays them one to a row below `sm` and two
  from `sm`, `/about` one, two and three from `lg`, where both laid two to a row below `sm` before.
  The tile's list form goes, and with it #408's lost focus band, which
  `tests/node/public-hover.test.ts` now keeps from coming back: an element with
  `focus-ring-banded` takes no unguarded `hover:shadow-*` (#393 retro). §2, §3.1 (`accent-warm`),
  §7.1, §7.3, §7.8, §8.4, §8.11, §8.12 and §9.9 state the cards, §10 drops #408's limit and names
  the pages #383 still covers (the Homepage's Quick Access, `/contact`), and `CODING_STANDARDS.md`
  "Public pages" gains the hover rule. Read at `2b70970` with `--all-text --fold` at the five
  widths on `/health`, `/about` and `/about` without its `organization` page: each name 16.54:1,
  each summary 5.07:1 at its lowest, every other text as before (`/about`'s summary over its ring
  4.85:1, unchanged); the rings with `measure-focus-contrast.ts` as §9.9 and §10 record them.
  Authority: spec #417 "The cards" and decisions 4 to 8 and 14, and #417 comment 7094711736.
- **v1.8 documents, measures and limits (2026-11-24, Feature 014 #421):** the feature keeps the one
  version step #418 took. Feature 014's banner, in place of #418's tile with the rest still to come,
  names the closed Announcement's tile and the cards with their sections, what each of #418 to #421
  built, that no token joins, and the tiles that keep their look; the Status line, as #418 wrote it,
  names the acceptance due on #417. #420's entry stays its own, one entry per ticket. §10 lists what
  the Product Owner picked for Feature 014 and decided on #418, #419 and #420, with each decision's
  source; its kept limits are the ones #420 left (#408's gone, #383's naming the Homepage's Quick
  Access and `/contact`). The readings Feature 014's tickets took were read again at the integration
  head `96b84c4` with each ticket's own script: the light tile's 10.94:1 and 5.78:1, a closed
  Announcement's tile's 4.97:1 and the cards' 16.54:1 and 5.07:1 that §3.2, §7.3, §8.3, §8.7 and
  §9.9 record are the same; each ticket's closing lines are the same but three texts', by 0.07:1 at
  most, on pages whose after images are byte for byte the tickets' (the fixtures' dates, a day
  later, move per-width readings alone); the cards' focus rings are the same line for line; and
  every page where only a tile changed keeps its height at the five widths
  (`docs/evidence/421-light-tile-cards-evidence-round.md`). Authority: spec #417 "Documents" and
  "Decisions the Product Owner made", the decisions on #418, #419 and #420, the notes on #421, and
  #421 comment 7118897822 (the walkthrough). No page changed.
- **v1.9 Search on the field (2026-11-24, Feature 015 #433):** `/search` opens on a list's deep
  field (§7.8): its breadcrumb หน้าแรก › ค้นหา, the label "ค้นหา", the H1 "ค้นหาข้อมูล", which was
  "ค้นหา", with `search` in the heading's tile, and the lead in the start state alone; the title in
  the head, the description, the canonical address, `noindex` and the empty states' words stay.
  The Homepage hero's search pill becomes the site's one (`SearchPill`, §8.1): `/search` shows it
  under the heading block, holding the query, with the placeholder "ค้นหาบริการ ข่าวสาร หน่วยบริการ
  หรือเอกสาร…", up to 640 px from `lg` and without the hero's submit state, so the page has no
  script; the hero's search is the same pill as before. In the start state nothing lies over the
  field's edge; otherwise the state's empty state does, or with results the eight group links and
  the count on a white card, then the results, as before, and the pager, 32 px apart, and a group
  at 0 or a page past the last its empty state under the card. With motion allowed the heading
  block, the lead and the pill rise in. `PageHeading`, which no page uses now, and `/search`'s
  bordered `SearchForm` go. The Status line and a Feature 015 banner name the feature, and §2, §5,
  §7.1, §7.8, §8.1 and §8.9 name the page. Authority: spec #432 "The search pill", "`/search`: on
  the field", "`/search`: each state over the field's edge", "Motion" and decisions 2, 4, 8 and 9,
  and #432 comment 7121642793.
- **v1.9 A search result's row (2026-11-24, Feature 015 #434):** each result on `/search` is a
  white row that is one link, the Health Report row's (§7.3), with the light row tile holding its
  kind's list heading icon, `info` for a Basic Page (§5; `KIND_ICONS` in
  `src/lib/search-matcher.ts`), in place of the flat card with its linked title; the rows are 14 px
  apart and reveal as they come into the window (§7.8). Its text stays: the facts line, the title,
  now `text-primary` and shown whole, the snippet with its marks, now regular at label size below
  `sm`, and the status label. The Announcement's, the Health Report's and a result's rows now share
  one row (`LinkRow`, §7.1), each looking as before; under the pointer a result's row behaves as
  the Health Report row, the `deep` shadow coming with the move only where motion is allowed.
  §3.1, §3.2, §5, §7.1, §7.3, §7.8 and §8.12 name it, and §7.3 no longer says search results keep
  their own. Authority: spec #432 "A result's row", "Motion" and decisions 3 and 10, and #434
  comment 7124814084 (the shadow under reduced motion and the shared row).
- **v1.9 The 404 page on the field (2026-11-24, Feature 015 #435):** the site's 404 page opens on a
  list's deep field without a breadcrumb (§7.8), under the label "ขออภัย" over its H1, unchanged,
  with `search-x` in the heading's tile, and its sentence, unchanged; the search pill (`SearchPill`,
  §8.1), empty with the hero's placeholder, takes the place of the link to `/search`, and
  "กลับไปหน้าแรก" and "ติดต่อเรา" become `/services`' links under its lead, now shared as
  `FieldLinks`, in place of the three buttons. Nothing lies over the field's edge. Its status, its
  title in the head, its unmarked navigation and its words stay, the same on every page that
  answers the site's 404. With it every public page has the new design. §2, §5, §7.1, §7.8 and
  §8.1 name it. Authority: spec #432 "The 404 page", "The search pill", "Motion" and decisions 5,
  6 and 11, and #432 comment 7121642793.
- **v1.9 documents, measures and limits, and the search pill's focus ring (2026-11-24, Feature 015
  #436):** the feature keeps the one version step #433 took. Feature 015's banner, rewritten from
  #433's present tense, names what #433 to #435 built: `/search` on the field with the site's one
  search pill, a result's row with the light row tile, the 404 page on the field with the pill and
  `/services`' links, that the 404 page answers and discloses as it did, and that no token joins; the
  Status line says every public page has the new design and names the acceptance due on #432. In
  #436's walkthrough the Product Owner asked that the search field show no border under focus: on
  the Homepage, `/search` and the 404 page, while the field has focus the whole pill takes the
  `accent-warm` ring 2 px outside it and the field none, the button keeping its `brand-primary`
  ring, and a browser without `:has()` keeps the field's own ring (§8.1); §3.2 records the ring's
  contrast. §7.3's result row drops an "as before" that no longer had a before, and §8.9 names the
  404 page's pill beside `/search`'s, without a submit state or a script. §10 lists what the Product Owner picked for Feature 015 and decided on #433, #434 and
  #436, with each decision's source, and keeps the label's slashes as a known limit until the
  issue after the release. The readings Feature 015's tickets took were read again with each
  ticket's own script at `6c9731d` and at `0015f4f`: each ticket's closing lines are the same at
  both but #433's found page's 17 result titles, the cards #434 replaced; three per-width readings
  of the H1 on the field differ by 0.11:1 at most, on pages whose after images are byte for byte the
  tickets'; the rows' focus rings are the same line for line; and every after image at both
  commits is byte for byte its ticket's, the Homepage's the same as before the feature
  (`docs/evidence/436-search-404-evidence-round.md`). Authority: spec #432 "Documents" and
  "Decisions the Product Owner made", the decisions on #433 and #434, the notes on #436, and #436
  comment 7135305142 (the walkthrough and the ring).
- **v1.10 the blueprint's version (2026-11-25, Feature 016 #452):** §13 cites `10` at v2.10, which
  takes Feature 016's decisions on the Production host, its proxy, its monitoring and the nightly
  Recovery Set. No page, token, component or measure changes, and §1 to §12 stand as v1.9 left
  them. Authority: spec #450 "The documents and the language"; CODING_STANDARDS "Documents",
  Citers and Amendments.
- **v1.11 the Feedback page (2026-12-09, Feature 018 #513):** §9.12 records `/contact/feedback`,
  the site's first form with several fields, and its pattern: the radio tiles, the fields and their
  marks, the refusals under their fields, the failed send's alert and the sent card with the
  Reference number; after the review, the refused state's summary, title and `status-error` edges,
  "เสนอแนะ" in §4.1's list, "1 วันทำการ" kept together and 1567 as a link (#513 comment
  7568283528). §3.1 gains `status-error` and `status-error-soft` (spec #512, P2), and the
  `hero-chip` row the handling pill; §3.2 their contrast, and the alert colour in place of "There is
  no alert colour". §7.1 names `FeedbackForm`, `FeedbackSent`, `ListHeading`'s `under-lead` slot and
  `OfficeContactDetails`' `other` rows. §9.10's first route card leads to the Feedback page with its
  new sentence and button (#512 comment 7557355131, item 1). Authority: spec #512, #512 comment
  7557355131 and #513 comments 7557846433 and 7568283528.
- **v1.11 the Reference number's copy button (2026-12-10, Feature 018 #515):** §9.12 records the
  copy button on the sent state, its place beside or under the number, its look as
  "กลับหน้าติดต่อเรา" with 20 px icons, its copied and refused labels and status, and that it is the
  site's second client script, absent without JavaScript or the Clipboard API; §8.9 and §11 count
  the site's two scripts, and §7.1's `FeedbackSent` holds the button. Authority: spec #512
  "Mechanism" and #515 comments 7577911855 and 7578700272.
- **v1.11 the units' order on the Personnel page (2026-12-14, #511):** §7.3's unit panel puts the
  units holding Leadership first on `/about/personnel`, by the lowest Leadership order among their
  people with ties in Thai order, then the other units in Thai order, the Personnel without a unit
  still last; inside a panel the leaders come first in Leadership order. This replaces spec #51's
  Thai order for the units holding Leadership. No token, component or measure changes. Authority:
  the Product Owner's choice of 2026-12-05 ("กลุ่มที่มีผู้บริหารขึ้นก่อน"), recorded on #511.
- **v1.12 the lightbox (2026-12-15, Feature 019 #552):** §9.13 records the lightbox in which an
  Activity's photos and a Post page's picture open; §9.1 makes the picture and "เปิดภาพขนาดเต็ม" one link, and §9.2 says the
  photos fold without JavaScript in place of "No JavaScript". §3 rule 4 names the lightbox's
  stylesheet as its one exception, §3.2 gains its contrast, §7.1 `Lightbox`, and loses `ArrowLink`,
  whose last user was the post's picture; §8.9 and §11 count the site's three scripts. §5
  gains the lightbox's icons. The discs under the controls, a tap on the picture that does nothing, a
  pinch that does not close, a One Page's zoom from its top left corner and the five-second wait are
  the Product Owner's answers of 2026-12-15 (#552 comment 7727395557). Authority: spec #551,
  decisions 1 to 19.
- **v1.12 a press leaves the reveal as it is (2026-12-15, #555):** §8.12 says a part's reveal ends at
  once for the keyboard's focus and not for a press, which used to move the Homepage's Leadership
  link between the press and its release. No token, component or measure changes. Authority: #555,
  which the Product Owner asked for on 2026-12-15 (#277 comment 7733421322, item 2), and the press
  after the keyboard's focus, accepted there (#555 comment 7735485563).
- **v1.12 the engineering baseline names Astro 7.4.14 (2026-12-18, #610):** §1's engineering baseline
  follows the upgrade of astro from 7.3.5 for three `npm audit` advisories. No token, component or
  measure changes. Authority: #610, the Product Owner's option 1 of 2026-12-18.
- **v1.12 the blueprint's version (2026-12-24, #659):** §13 cites `10` at v2.11, which allows the
  upgrades and security patches the Product Owner approves. No page, token, component or measure
  changes. Authority: spec #506 D16 and its comment 8000751094; CODING_STANDARDS "Documents",
  Citers and Amendments.
- **v1.12 the engineering baseline names PostgreSQL 18.7 (2026-12-24, #665):** §1's engineering
  baseline follows the move of the database image from 18.6 for the vulnerabilities 18.7 fixes. No
  page, token, component or measure changes. Authority: #665, which the Product Owner chose on
  2026-12-24 (#659's decisions of that date, item 3).
- **v1.13 the blueprint's version (2026-12-25, Feature 020 #681):** §13 cites `10` at v2.12, which
  puts Feature 020's e-GP importer under its Extension Gate. No page, token, component or measure
  changes, and §1 to §12 stand as v1.12 left them. Authority: spec #680 "The public pages" and
  "Documents that change with the code"; CODING_STANDARDS "Documents", Citers and Amendments.
- **v1.13 §13 names the blueprint without its version (2026-12-25, Feature 020 #681 retro):** each
  new version of `10` had made a version entry here, v1.10 at #452, v1.12 at #659 and v1.13 at
  #681, for tickets that change no design rule. No page, token, component or measure changes. Authority: #681
  comment 8055669514, item 4.
- **v2.0 the foundations and the shell (2026-12-27, Feature 021 #693):** §2 opens with Feature 021's
  direction, and Features 008 to 015's stands for each page's content until its ticket. §4 has Mitr
  and Anuphan in place of Noto Sans Thai, whose files leave. §3.1 gains `sky`, `peach` and `sage`,
  Feature 021's type scale, the radius 28, the shadows `soft` and `lift` and the breakpoint `wide`,
  and loses `header-nav-item` and `--menu-height`; `header` is a hairline alone, `header-title` is
  fluid below 411 px, and `--header-offset` is 68 px, none on a window under 480 px high. No colour
  changes its value. §6 brings `md` and `wide` into use, with gutters of 16, 24 and 40 px in place of
  16 and 24. §7.4 is the new shell: the menu behind one button at every width, its panel over the page
  and hidden once focus leaves the header, six entries without "หน้าแรก", and the footer's card
  with the identity and the policy pages' links alone; `/contact` keeps the official channels.
  §3.2, §7.1, §7.3, §9.10, §9.12, §10 and §11 follow.
  Authority: spec #692 "Foundations" and "The shell", its comments 8097192458 and 8097715583, and
  #693 comments 8098093299 (how the panel closes, and the button under 360 px), 8099520843 (the
  footer's two links), 8099701394 (a heading's numbers in Mitr) and 8107872916 (the panel's shade).
- **v2.0 the Homepage's hero, headings and order (2026-12-27, Feature 021 #694):** the Homepage opens
  on a light band with a wave under it, the headline, the search and the Featured item in a white
  card with two drawings, or one centred column with four (§8.1). A section opens with
  `SectionTitle`, its H2 and a link to its list, and the sections stand on white and on the page's
  colour in turn with a space of their own (§8, §8.2, §8.4 to §8.11). The Leadership strip comes
  first, the Health Service Discovery section leaves (§8.9), the Announcements' rows take the whole
  width (§8.7) and the Contact Summary's heading stands above its card (§8.11). §5.1 is the drawings'
  rule and §5 names it as the icon rule's one exception. §8.12 has the drawings' round in place of
  the hero's entrance. §2, §3, §3.1, §3.2, §4, §6, §7.1, §7.3, §7.8, §9.1, §9.2, §9.7 to §9.10, §10
  and §11 follow; the search pill's description moves to §7.8 with the two pages that keep it. No
  token changes its value. Authority: spec #692 "The hero (every page)", "The Homepage", "Section
  heading", "Illustrations" and "Motion", and #694 comments 8110346911 (a Featured item without a
  picture, the Announcements' heading and the Contact's) and 8112994066 (the hero search's edge),
  and #692 comment 8115423830 (the headline's and the subline's words).
- **v2.0 the Homepage's Leadership strip, Services and Quick Access (2026-12-27, Feature 021 #695):**
  the strip lies on its section's ground, with pictures of 64 px without a ring and one row from
  `wide` (§8.5). A Service is a card in one of six tints with a wave, a drawing by its icon name and
  its whole summary at every width (`ServiceCard`, §8.4), and a shortcut a quiet tile with a drawing
  by its destination, which another website may be (§8.11). §5.1 has the two tables, and the
  drawings a page did not show before; §8.12 a card's drawing, which plays its round under the
  pointer and on focus alone. §3.1 gains `service-name` and `tile-label`; the measures of the
  catalog's card move from §8.4 to §7.3, and the compact Quick Access card leaves. §2, §3, §3.2, §4,
  §5, §6, §7.1, §7.3, §7.8, §8, §8.2, §9.8, §9.9 and §10 follow. No token changes its value.
  Authority: spec #692 "Service card", "The Homepage", "Illustrations" and "New rules" 7, its
  comment 8063394880, and #695 comment 8115974934 (when a drawing moves, the three drawings no name
  chooses left out, the label under its drawing in a narrow tile, and the two type sizes).
- **v2.0 the Homepage's News and Activities (2026-12-27, Feature 021 #696):** News is a lead story, its
  picture whole in a frame, with up to four rows (§8.6), and the Activities one large tile with four
  small cards, or small cards alone with fewer than five (§8.10). The small card is a shared piece, and
  a portrait picture shows whole on it (`SmallCard`, `CardPicture`, §7.3). `ContentCard` is the lists'
  alone, so the News card's measures the Homepage and a list shared stand in §7.3. §3.1 gains
  `lead-title`, `large-tile-title`, `row-title` and `small-card-title`. §2, §3, §3.2, §4, §5, §6, §7.1,
  §8, §8.2 and §8.12 follow. No token changes its value. "สุขภาพ" joins §4.1's list, and §10's note on a
  unit's name follows. Authority: spec #692 "The Homepage", "Shared pieces" and "Titles", and #696
  comments 8120680399 and 8122510523.
- **v2.0 the Homepage's Health Information and Contact Summary, and the cards' motion (2026-12-28,
  Feature 021 #697):** Health Information has chips 44 px high (`Chip`) over cards of words alone
  (`TextCard`, §7.3, §8.8), in place of the cards with a picture. The Contact Summary is one panel in two
  halves with its heading in it, and gains the email, the official channels and a button to the
  Feedback page (§8.11). A text card and a Quick Access tile rise under the pointer and on the
  keyboard's focus, and a News and an Activity answer the focus as they do the pointer (§7.3, §8.11,
  §8.12). §3.1 gains `card-title-fluid`, `telephone-large` changes its value to 34 to 52 / 1.15, and
  `telephone` leaves. §2, §3, §3.2, §4, §5, §6, §7.1, §7.4, §8, §8.2, §9.1, §10 and §11 follow. Authority:
  spec #692 "Chips", "Text card", "The Homepage" and "Motion", and #697 comments 8109877522 and
  8132826995.
- **v2.0 the News lists, on the light hero (2026-12-28, Feature 021 #698):** `/news` and Health News
  leave the deep field for the inner page's light hero, with the newest News in its card and centred
  without one, chips in place of the filter form and of the link to Health News, picture cards that show
  every picture whole, a new pager and a new empty state (§7.9, §7.3). The category and the summary
  leave the News cards, and a first page shows its twelve News as one and eleven. The breadcrumb takes
  one line at every width in that hero (§7.5; Sitemap `03` §14). `HeroCard` is the Homepage's Featured
  card as a shared piece, which looks as it did. §3.1 gains `picture-card-title`, §3.2 the lists' readings. §2, §4, §5, §5.1, §6,
  §7.1, §7.6, §7.7, §7.8, §8.1, §8.12 and §10 follow. Authority: spec #692 "The hero (every page)", "Chips",
  "Shared pieces" and "News and Health News", and #698 comments 8138046527 and 8141557688.
- **v2.0 a News item's page and a Basic Page (2026-12-28, Feature 021 #699):** both leave the deep field
  for the inner page's light hero. A News item's picture stands whole in the hero's card in place of the
  frame that followed the text, its Health Topics are chips in the hero, its category no longer shows, its
  text is one centred column on white, the pictures at the end of its body show under "ภาพเพิ่มเติม" and open
  in the lightbox, and the four newest other News close the page (§9.3, §9). `/pages/{slug}` has the
  centred hero and the same column (§9.9); `/about` and `/about/organization` look as they did. §2, §3.1,
  §3.2, §4, §5, §5.1, §6, §7.1, §7.3, §7.9, §8.12, §9.1, §9.13 and §10 follow. Authority: spec #692 "The hero
  (every page)", "A News item", "Basic Pages" and "New rules" 4, and #699 comments 8145570671 and 8151526250.
- **v2.0 the Health Content list and its pages (2026-12-28, Feature 021 #700):** both leave the deep field
  for the inner page's light hero. The list has chips in place of the filter form and cards of words with
  their whole summary, two to a row, in place of the cards with a picture, and its newest item has no place
  of its own (§7.9, §7.3). A page has its picture whole in the hero's card in place of the frame that
  followed the text, its Health Topics as chips in the hero, its text in one centred column on white with
  the source under a rule, and the two newest others at its foot (§9.14, §9). Under three ancestors the
  breadcrumb's last name takes a line of its own on a phone, and on every light hero it does at a large text
  size, which amends #698's one line at every width (§7.5). `ContentCard` is the Activities list's
  alone. §2, §3, §3.1, §3.2, §4, §5, §5.1, §6, §7.1, §7.6, §7.7, §7.8, §8.8, §8.12, §9.1, §9.13 and §10 follow.
  `text-secondary-on-soft` goes from `#5d6a64` to `#5a6761` for the whole site: the lighter one read 4.48:1
  on this hero at 768 px, and a reading of it taken before #700 is a little higher now (§3.1, §3.2). Beside a card the breadcrumb ends
  before its drawing. Authority: spec #692 "The hero (every page)", "Chips", "Text card", "Health Content
  list", "Health Content page" and "New rules" 4, and #700 comments 8154288090, 8156577440 and 8157518684.
- **v2.0 the Activities list and an Activity's page (2026-12-29, Feature 021 #701):** both leave the deep
  field for the inner page's light hero. The list has the newest Activity in the hero's card, in place of the
  large card, and photo cards with a 3:2 photograph, the place on the date's line and the start of the
  story (`PhotoCard`), in place of `ContentCard`, `ListCardGrid` and `ActivityCardGrid`; a first page shows its
  twelve as one and eleven (§7.9, §7.3). A page has when and where it was held in its hero, its picture whole
  in the hero's card in place of the frame beside the text, its story and "ผู้เข้าร่วม" in one centred column,
  its photographs 4:3 and three to a row, folding after nine and after eight on a phone, their captions whole
  and the set whole on paper, and the four most recently held others at its foot (§9.2, §9). `LatestNews`
  becomes `LatestAtFoot`, which both pages share, and `PostColumns`, without its picture and its two columns,
  `TextUnderField`. The utilities `plain-visual` and `deep-visual` leave with the cards that used them. The
  lightbox gives the focus back to its link also after the skip link was followed (§9.13). §2, §3, §3.1, §3.2,
  §4, §5, §6, §7.1, §7.4, §7.6, §7.8, §8.12, §9.1, §9.9, §9.11, §9.13 and §10 follow. No token changes its value. Authority: spec
  #692 "The hero (every page)", "Activities", "Shared pieces" and "New rules" 4, and #701 comments
  8168702766, 8169369954 and 8172815977 (on a phone, the photographs' rows 16 px apart, and when and
  where on one edge in the hero without a picture).
- **v2.0 the Announcements list (2026-12-29, Feature 021 #702):** the list leaves the deep field, its label
  "แจ้งให้ทราบ" and the Homepage's rows for the inner page's light hero with a chip for each type, and rows
  with a date tile in one white panel (`DateTileRow`; §7.9, §7.3). `?type=` narrows it (Sitemap `03` §6),
  and the menu's panel leads to the procurement Announcements. A row states "เปิดรับ" and "ปิดรับ", its
  type is plain words in place of a coloured badge, and a closed one is outlined. `AnnouncementRow` is the
  Homepage's alone and `RowTile` loses its closed look. §3.1 gains `tile-day` and `tile-month`, §3.2 the
  list's readings, and §4.1's list "ทันตกรรม". §2, §3.1, §3.2, §4, §5, §7.1, §7.3, §7.6, §7.8, §8.7, §8.12 and
  §9.4 follow. No token changes its value. Authority: spec #692 "The hero (every page)", "Chips", "Shared
  pieces", "Announcements list" and "New rules" 2, #693 comment 8097453330 and #702 comments 8177526607 and
  8180236982.
- **v2.0 the Homepage's Announcements (2026-12-29, Feature 021 #703):** the four rows of Feature 008 become
  two groups, "รับสมัครงานและประกาศทั่วไป" and "จัดซื้อจัดจ้าง", side by side from 1,024 px, each a white
  panel with its own link and up to three of the Announcements list's date-tile rows
  (`HomeAnnouncementGroup`, `DateTileRow`; §8.7, §7.3), and the section's heading loses its link (§8). The
  coloured category badges, the round arrow, the 10 px move and "วันที่เริ่มต้น" and "วันที่สิ้นสุด" leave
  with `AnnouncementRow` and `AnnouncementStatusLine`; `RowTile` is decorative on every row again, and
  `LinkRow` is the Health Report's and the search result's. The tokens `topic-blue` and
  `procurement-text` leave with the badge. §4.1's list gains four words. §2, §3.1, §3.2, §4, §5, §6, §7.1, §7.3, §7.8, §8, §8.2, §8.12 and §9.4
  follow. No token changes its value. Authority: spec #692 "New rules" 1 and "Shared pieces", #694 comment
  8110346911 and #703 comments 8182471285 and 8184443850.
- **v2.0 an Announcement's page (2026-12-29, Feature 021 #704):** the page leaves the deep field and the card
  over its edge for the light hero: a chip for each type to the narrowed list, the state in the date-tile row's
  pill, and "วันที่ประกาศ", "เปิดรับ" and "ปิดรับ" each once, in place of "วันที่เริ่มต้น" and "วันที่สิ้นสุด"; "เผยแพร่"
  shows only without a "วันที่ประกาศ". Its Documents are file rows, a new piece (`FileRow`; §7.3), in the
  hero's card, its text stands in one centred column, and three others of its type follow under the type's
  name (§9.4, §9). `HeroFacts` and `AnnouncementStatePill` are shared with an Activity's page and the
  date-tile row. The dotted status label leaves, and the token `status-closed` with it. What §9.4 said of the
  header and the card on the field is §9.1's, and of the related Documents §9.7's. §2, §3.1, §3.2, §4, §5, §6, §7.1, §7.3, §7.8,
  §7.9, §8.12, §9.5 to §9.9 and §10 follow. No other token changes. §4.1's list gains four words. Authority: spec #692 "An Announcement's page", "Shared
  pieces" and "New rules" 4, and #704 comment 8187103682. Beside more than three files the title, the state and
  the dates start at the top of the card, from `lg` (#704 comment 8189375787).
- **v2.0 the Documents list and a Document's page (2026-12-30, Feature 021 #705):** the list leaves the deep field
  for the light hero with its filter form as the card (`HeroFilterForm`; §7.7, §7.9), a field only while it has a
  value to offer, over file rows (§7.3), so a Document's date and summary leave the list. The page leaves the
  field and the card over its edge for the light hero: its type in a label, a superseded or expired status and
  the next one before the summary, its facts behind green rules without the type, its file in the card with one
  button, and three others of its type and fiscal year at the foot (§9.5). A Basic Page's related Documents are
  file rows, on `/pages/{slug}` under their name alone and on `/about` and `/about/organization` under the
  heading they had (§9.9); a Service's keep the Document row. `HeroFilesCard`, `FileKind`, `StatePill` and
  `src/lib/pill.ts` are shared with an Announcement's page. §2, §3.1, §3.2, §4, §5, §6, §7.1, §7.3, §7.6 to §7.9,
  §8.12, §9.1, §9.6 and §10 follow. No token changes. §4.1's list gains 33 words in one step (#705 comment
  8201292271), and two seen broken on the list; a kept word may break in a window under 14 rem, and §10's limit on
  "หน่วยงาน" leaves with them. Authority: spec #692 "Documents" and "New rules" 4, #704 comments 8187103682 and 8190714585, and
  #705 comment 8203073533.
- **v2.0 the Health Service Directory and a Health Service's page (2026-12-30, Feature 021 #706):** the directory
  leaves the deep field for the light hero with its counts and its search as the card (§7.7, §7.9), over a line
  with the number that match and directory rows in one panel, a new piece (`HealthServiceRow`; §7.3). The page
  leaves the field and the card over its edge for the light hero: its types in a label, one out of service under
  its name alone, its official name and its facts behind green rules, its place and contact in the card, its
  Services as cards with a drawing, and every other one of its first Area at the foot (§9.8). "เปิดแผนที่" is
  underlined text on both. `HeroFilesCard` is `HeroDetailsCard`, since it now holds more than files; `HeroLabel` and
  `FactsLine` come out of a Document's page and a file row. Six more words stay whole in a title (§4). `PostHeader` loses its `attention` pill, `FilterForm`
  its text field and `HomeServiceCard` its H3, each with its last user. §2, §3.1, §3.2, §4, §5, §6, §7.1, §7.3, §7.5, §7.6,
  §7.7, §7.8, §7.9, §8.4, §8.9, §8.12, §9, §9.1, §9.7 and §10 follow. No token changes. Authority: spec #692 "Health Services",
  "Shared pieces" and "New rules" 4, and #706 comments 8207951842, 8209719427, 8210829819 and 8212965762.
