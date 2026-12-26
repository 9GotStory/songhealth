# Feature 021 prototype: the illustration-led redesign of every public page

A throwaway prototype for Feature 021 (spec #692), built between 2026-12-24 and 2026-12-25. It
lives on the branch `prototype/illustration-redesign` only; `main` keeps the decisions, not the
code. It is static HTML built by scripts, and the development runtime never served it.

**It is the source of the look, not of behaviour.** Each rule of the built pages belongs in the
spec, `docs/design/DESIGN.md` and the code, ported from the spec with a test.

## The question

The Product Owner changed the public site's direction to an illustration-led look ("เราจะเปลี่ยน
แนวทางของเว็บไซต์ใหม่"): what should the Homepage and then every other public page look like? The
Product Owner gave the Homepage its Visual Sign-off on 2026-12-24 and every inner page on
2026-12-25, and answered the spec's eleven confirmations the same day (#692 comments 8062454817
and 8062590272).

## What is on this branch, and what is not

The prototype was built on the live site's own content, read as a visitor with GET requests, so
only its builders and this record are published (README "Prototype workspace"). Its data, built
pages and screenshots stay on the development host, in the clone's ignored
`.tmp/prototypes/redesign-home/`.

| File in `docs/prototypes/illustration-redesign/` | What it is |
| --- | --- |
| `styles5.css` | The Homepage's stylesheet: the tokens as variables, the shell, the hero, every Homepage section. The source of the measures the spec's "Foundations" names. |
| `styles6.css` | The inner pages' rules, on the same variables. |
| `art.mjs` | The illustration set and the small icons, as SVG strings. |
| `build.mjs` | The first round's builder; `build5.mjs` imports its helpers. |
| `build5.mjs` | The Homepage's builder (v9, the signed-off one). |
| `shell.mjs`, `shell.css` | The header, the menu's panel and the footer as picked on 2026-12-26 (#692 comment 8097192458), with their measures. `build5.mjs` puts them on every page; the header and footer it had before stay in it as `headerBefore` and `footerBefore`, and their rules in `styles5.css` "01 Header" and "12 Footer". |
| `build6.mjs` | Every inner page's builder: the shared `hero`, the section head, and one block a page. |
| `round7.cjs` | The check each page went through: ten widths, axe-core, targets, headings. |

The builders here do not run as they are: they read content files that are not published, and
`build.mjs` reads a first-round stylesheet that is not here. They differ from the working copies in
two ways, made for this branch: the live Announcement and Document titles they named are replaced
by made-up ones, and the office's telephone number and email address by placeholders.

Breakpoints in the stylesheets are in em: 40em is 640 px, 48em 768 px, 62.5em 1,000 px and 68.75em
1,100 px. The spec says where the build's breakpoints differ ("Foundations", confirmation 1).

Checks, all in Chromium by the session that built the pages (self-review): every page at ten widths
from 320 to 1,440 px with no element past the window, axe-core with no violation at 375 and 1,440
px, no target under 44 px, headings in order; text at 200% and WCAG 1.4.12 spacing on at least one
page of each kind. Not tested: Safari, Firefox, a real phone, a screen reader, a keyboard walk by
hand.

## Each page's design

### Status

| Page | Address | Status | Prototype file in `out/` | Decision |
|---|---|---|---|---|
| Homepage | `/` | Signed off, 2026-12-24 | `songhealth-home-v9-signed-off.html` | H17 |
| News list | `/news` | Accepted, 2026-12-25 (redrawn on the Homepage's parts) | `news-list.html` | H30 (H29, H18) |
| News page | `/news/{slug}` | Accepted, 2026-12-25 (redrawn) | `news-portrait`, `news-text`, `news-landscape`, `news-square` | H30 (H29, H18) |
| Announcements list | `/announcements` | Accepted, 2026-12-25 (redrawn) | `announcements.html`, `-2`, `-recruitment`, `-procurement`, `-general` | H30 (H29, H19) |
| Announcement page | `/announcements/{slug}` | Accepted, 2026-12-25 (redrawn) | `announcement-open.html`, `announcement-file.html` | H30 (H29, H20) |
| Health News | `/news/health` | Accepted, 2026-12-25 | `news-health.html` | H31 |
| Activities list | `/activities` | Accepted | `activities.html` | H28 (H21 to H27) |
| Activity page | `/activities/{slug}` | Accepted | `activity-photos.html`, `activity-square.html`, `activity-poster.html` | H28 (H21 to H27) |
| Health Content list | `/health/content` | Accepted, 2026-12-25 | `health-content.html`, `health-content-<topic>.html` (seven) | H31 |
| Health Content page | `/health/content/{slug}` | Accepted, 2026-12-25 | `health-<slug>.html` (seven) | H31 |
| Service catalog | `/services` | Accepted, 2026-12-25 | `services.html`, `services-<category>.html` (three), `services-empty.html` | H32 |
| Service page | `/services/{slug}` | Accepted, 2026-12-25 | `service-vaccine.html`, `service-rights.html` | H32 |
| Health Service Directory | `/health-services` | Accepted, 2026-12-25 | `health-services.html`, `health-services-<area>.html` (eight), `health-services-none.html` | H33 |
| Health Service page | `/health-services/{slug}` | Accepted, 2026-12-25 | `health-service-hospital.html`, `health-service-huamueang.html`, `health-service-maeram.html` | H33 |
| Documents list | `/documents` | Accepted, 2026-12-25 | `documents.html`, `documents-plan-2569.html`, `documents-none.html` | H34 |
| Document page | `/documents/{slug}` | Accepted, 2026-12-25 | `document-plan.html`, `document-old.html` | H34 |
| ITA list | `/ita` | Accepted, 2026-12-25 | `ita.html` | H35 |
| ITA fiscal year | `/ita/{year}` | Accepted, 2026-12-25 | `ita-2570.html`, `ita-2569.html`, `ita-2568.html`, `ita-2567.html` | H35 |
| MOIT page | `/ita/{moit}` | Accepted, 2026-12-25 | `ita-moit-2-2569.html`, `ita-moit-1-2569.html`, `ita-moit-6-2569.html`, `ita-moit-22-2569.html`, `ita-moit-1-2570.html` | H35 |
| Feedback ("ร้องเรียน") | `/contact/feedback` | Accepted, 2026-12-25 | `feedback.html`, `feedback-refused.html`, `feedback-failed.html`, `feedback-sent.html` | H36 |
| About | `/about` | Accepted (H37) | `about.html` | DECISIONS 2.20 |
| About: organization, leadership, personnel | `/about/organization`, `/about/leadership`, `/about/personnel` | Accepted (H37) | `about-organization.html`, `about-leadership.html`, `about-personnel.html` | DECISIONS 2.20 |
| About: policies, plans, results | `/about/policies`, `/about/plans`, `/about/results` | Accepted (H37) | `about-policies.html`, `about-plans.html`, `about-results.html` | DECISIONS 2.20 |
| Contact | `/contact` | Accepted (H38) | `contact.html`, `contact-channels.html` | DECISIONS 2.21 |
| Search | `/search` | Accepted (H40) | `search.html`, `search-found.html`, `search-nothing.html`, `search-short.html`; `search-failed.html` drafted after H40 | DECISIONS 2.22, 2.23 |
| 404 page | any missing address | Accepted as redrawn (H40, H39) | `not-found.html` | DECISIONS 2.22 |
| Other status pages (400, 403, 500, 503) | none of its own | Accepted (H41) | `error-400.html`, `error-403.html`, `error-500.html`, `error-503.html` | DECISIONS 2.23 |
| Basic Page | `/pages/{slug}` | Accepted (H40) | `page-privacy.html`, `page-accessibility.html` | DECISIONS 2.22 |
| Health hub | `/health` | Accepted (H42) | `health.html` | DECISIONS 2.24 |
| Health Reports list | `/health/reports` | Accepted (H42) | `health-reports.html` (sample rows), `health-reports-none.html` (the live state) | DECISIONS 2.24 |
| Health Report page | `/health/reports/{slug}` | Accepted (H42) | `health-report-dengue.html`, `health-report-performance.html` (samples) | DECISIONS 2.24 |

### What every page shares

- **Look:** illustration-led on the current tokens; Mitr 500/600 for headings, Anuphan 400 to 600 for
  text and for numbers (telephone, date tiles). Content 1200 px wide; gutters 16 / 24 / 40 px.
- **Header (drawn again on 2026-12-26, #692 comment 8097192458):** a white bar, the same at every
  width: the emblem and the office's name, the search link and one dark button "เมนู". No entry of
  the menu stands in the bar.
- **The menu's panel,** opened by the button, white, under the bar: six entries as headings
  (เกี่ยวกับเรา, ข่าวสาร, บริการประชาชน, ข้อมูลสุขภาพ, เอกสารเผยแพร่, ITA), each a link to its section with
  its pages under it, the current section's heading marked. One column under 768 px, three from
  768 px, six from 1,100 px. At its foot "ติดต่อเรา" and, off the Homepage, the telephone number
  with the hours.
- **Footer:** a dark rounded card in the page's column on the page's colour: the emblem, the name
  and the tagline; on an inner page "ติดต่อสำนักงาน" with the telephone number and the hours; the
  six entries in one line; then Contact and the two policy links. The Homepage's footer has no
  telephone number: its Contact section stands right above it.
- **The shell's checks** (2026-12-26, self-review, Chromium): on the 113 built pages nothing is past
  the window at 320 and 1,440 px with the panel closed or open; on five pages at 320, 375, 768,
  1,024, 1,100 and 1,440 px the bar is 68 px, no target is under 44 px and the open panel ends
  inside an 800 px window; axe-core reports no violation on those five at 375 and 1,440 px, the
  panel closed and open. **Known limit:** a 160 px window, which is a 32 px text size at 320 px,
  puts the name on its own row over the two buttons (a bar of 119 px), and the name's longest
  word is still past the window. Not checked: the keyboard's order, forced colours, the pages
  without JavaScript (the panel is a `details` element; closing it with Escape or a press outside
  is a script).
- **Top of every inner page: the Homepage's hero** (H28, H29), lower and tighter (H26): the tinted
  band with waves; the breadcrumb at its top, the page's own name last, on one line, cut with an
  ellipsis when long; words at the left (H1, then what belongs to it: a lead and filter on a list,
  dates and facts on a page of one item); at the right the white card with two drawings, holding the
  list's newest item or the page's picture or files. With nothing for a card, the Homepage's hero
  without a Featured item: one centred column, four drawings around it from 1000 px. Below 1000 px
  the card stands under the words.
- **Sections** under it alternate white and the page tint, each under the Homepage's section head.
- **Text of a page of one item:** one column up to 60em wide, in the middle of the page (H26, H27).
- **Latest items at a page's foot:** four of the Homepage's small cards (News, Activities) or the
  list's rows (Announcements).
- **Filter:** links as chips, each view its own address; the chosen one is dark. A value with nothing
  published is not offered.
- **Pager:** "หน้า N" with "หน้าก่อนหน้า" and "หน้าถัดไป", as the live site (it knows no total).
- **Titles:** never cut in a list; Thai compound words kept whole (`src/lib/thai-title.ts`).
- **Pictures:** a frame takes portrait, landscape and square (H14). Where a picture is the story
  (a poster), it is shown whole, never cropped.
- **Floor:** WCAG 2.2 AA, targets 44 px, text at 200%, no content lost at 320 px.

### Homepage `/`

Sections in order: hero with search and the Featured item; leadership strip; Services (6 cards);
News (one lead, four rows); Announcements (two groups: recruitment and general, procurement; three
rows each; a group with nothing current is left out); Health Content (topic chips, four text
cards, no pictures: H15); Activities (one large, four small); Quick Access (ITA, Document library,
Songhealth Data Center); Contact; footer.

- "ดูทั้งหมด" of the procurement group opens the Announcements list filtered to procurement; the other
  group's opens the whole list, since it holds two types (H19).
- **Owed by the Product Owner:** the real Service list (4 to 6), the Facebook Page, the hero's
  headline and subline, the Quick Access labels.
- **For staff:** closing dates on Announcements; two live Activities share a date and a title.

### News list `/news` (accepted, H30)

- Hero: H1 "ข่าวประชาสัมพันธ์", the lead, chips "ข่าวทั้งหมด" and "ข่าวสุขภาพ"; the newest News in the card
  ("ล่าสุด", date, title, "อ่านรายละเอียด"), its picture whole.
- "ข่าวก่อนหน้านี้" on white. From 640 px: picture cards, two across, three from 1000 px; each picture
  whole in a 4:3 frame on the mint tint; date and title under it. Below 640 px: rows with a 96 px
  square picture, date and title.
- Page 1 is the newest and the 12 after it (the prototype has 12, so 11 show); page size as live.
- The earlier version (a lower heading band, no card) is in `v1-news-announcements/`.

### News page `/news/{slug}` (accepted, H30)

- Hero: "เผยแพร่ <date>", the title, the health topics as chips; in the card the picture whole with
  "เปิดภาพขนาดเต็ม" (the lightbox, as live; not built here). A photograph is at most 480 px high; a
  portrait poster, which has words to read, up to 620 px, and then the title starts at the top of its
  column. Reading order on a phone: title, picture, text.
- The body, when the News has one: one centred column on white.
- "ภาพเพิ่มเติม" with the count on the page tint: the further pictures whole, three across from 640 px.
- "ข่าวล่าสุด" on white: four small cards, their pictures whole (new against the live site).
- **Gone with the redraw:** the picture standing in view beside a long text (H18's layout).
- **Not shown yet:** the summary under the title (none of the four stories has one).

### Announcements list `/announcements` (accepted, H30)

- Hero without a card (an Announcement has no picture): centred H1 "ประกาศ", the lead, chips "ทั้งหมด",
  "รับสมัครงาน", "จัดซื้อจัดจ้าง", "ประกาศทั่วไป". **New against the live site:** the filter by type (H16).
- Rows in one white panel on the page tint: date tile, title, and the type (only under "ทั้งหมด"; at
  the right from 768 px, above the title below it).
- States, when staff enter the dates: "เปิดอยู่" with "ปิดรับ <date>"; "ปิดแล้ว" with an outlined tile.
- Order and page size as live: current first, then closed, each newest first; 20 to a page.

### Announcement page `/announcements/{slug}` (accepted, H30)

- Hero, at the left: the type as a chip that opens that filter, the title, then with dates the state
  and "ปิดรับ <date>", then the announcement date and the opening and closing dates when set.
- **In the card: "เอกสารที่เกี่ยวข้อง"**, one row per file with its name (to the Document's page), type and
  size, and a "ดาวน์โหลด" button; below 640 px the button spans the row. On a phone the dates come
  before the files, so a closing date is read before the download.
- Up to three other Announcements of the same type at the foot (new against the live site).
- **Not shown yet:** details text and pictures in it (no live Announcement has text; one has a
  picture), an Announcement with no file (the centred hero would serve it).

### Health News `/news/health` (accepted, H31)

- The News list's page: hero with H1 "ข่าวสุขภาพ", the live lead, the chips "ข่าวทั้งหมด" and "ข่าวสุขภาพ" (chosen), and
  under the label "ประเด็นสุขภาพ" a second row of chips, one per Health Topic that published News carries
  (the live page's select, as links; each its own address). The newest Health News in the card.
- "ข่าวสุขภาพก่อนหน้านี้": the News list's picture cards; a card names its Health Topic after the date, as live.
- The menu marks "ข่าวสาร"; the breadcrumb is หน้าแรก / ข่าวสาร / ข่าวสุขภาพ.

### Health Content list `/health/content` (accepted, H31)

- No Health Content has a picture, and the Homepage shows it as text (PO, 2026-12-24): the hero without a
  card, centred H1 "ความรู้สุขภาพ", the live lead, the Health Topics as chips ("ทุกประเด็น" first; the live page's
  select, as links). Two drawings, at the hero's top corners: the chips reach where the lower two would stand.
- The Homepage's text cards on white, two across from 768 px: Health Topic and date, title, summary (the
  summary at every width here; the Homepage hides it below 768 px).
- The menu marks "ข้อมูลสุขภาพ"; the breadcrumb is หน้าแรก / ข้อมูลสุขภาพ / ความรู้สุขภาพ.
- **Not shown yet:** the pager (seven live items, one page), a card with a picture.

### Health Content page `/health/content/{slug}` (accepted, H31)

- Hero without a card, centred: "เผยแพร่ <date>", the title, the summary, the Health Topic as a chip that opens
  its view of the list (live has the topics under the body).
- The body in one centred column on white (headings, paragraphs, lists), then "แหล่งที่มา" under a rule, smaller.
- "ความรู้สุขภาพอื่น" on the page tint: two text cards (new against the live site).
- **Not shown yet:** a Health Content with a picture (it would take the News page's hero, the picture in the
  card), "ทบทวนล่าสุด" under the date (no live item has it).

### Service catalog `/services` (accepted, H32)

The live site has no Service (2026-12-25), so every Service in the prototype is a sample, marked.

- Hero without a card, centred: H1 "บริการประชาชน", the live lead, the Service Categories as chips ("ทุกหมวด" first;
  the live page's select, as links; only categories a published Service carries), then the live page's two
  links, "ค้นหาหน่วยบริการสุขภาพที่เกี่ยวข้อง" and "คู่มือและแบบฟอร์ม". Two drawings at the top corners.
- The Homepage's service cards on white, three across from 1000 px, two from 640 px: Service Category, name,
  summary, the arrow, a drawing. By name, as live.
- **With no Service** (`services-empty.html`, today's real state): the hero without chips, its two links, and one
  panel "ยังไม่มีข้อมูลบริการ" in the live words.
- **Open:** a Service's card shows a drawing, and staff choose a Lucide icon name today (`src/lib/service-icon.ts`);
  which drawing stands for which icon is not settled (ten drawings exist).

### Service page `/services/{slug}` (accepted, H32)

- Hero, at the left: the Service Category as a chip that opens its view, the name, the summary.
- **In the card: "ผู้ให้บริการ"**: who actually provides the Service in the live site's plain words (one of four
  sentences), then "หน่วยงานผู้ให้บริการ"; for a Service elsewhere, the button "ไปยังเว็บไซต์ของบริการ" with the line that
  names the site it leaves to. The live card's "หมวดบริการ" row is left out: the chip beside it says it.
- The guidance in one centred column on white, in the live order, each only when filled: ช่องทางรับบริการ,
  คุณสมบัติและเงื่อนไข, ขั้นตอนการรับบริการ, เอกสารที่ต้องเตรียม, สถานที่และช่องทางติดต่อ, ระยะเวลาดำเนินการ, ค่าธรรมเนียม, หมายเหตุ.
- "เอกสารที่เกี่ยวข้อง" on the page tint: the Announcement page's file rows with "ดาวน์โหลด".
- "หน่วยบริการสุขภาพที่ให้บริการนี้" on white: one panel of rows, each with its kind and subdistrict, name (to its
  page), address and "เปิดแผนที่"; "หน่วยบริการทั้งหมด" at the head.
- Two samples: every field filled (`service-vaccine.html`) and a Service elsewhere with channels only
  (`service-rights.html`).

### Health Service Directory `/health-services` (accepted, H33)

- Hero, at the left: H1 "หน่วยบริการสุขภาพที่เกี่ยวข้อง" (a size under the other lists': it is long), the live lead, and
  two facts, the count of Health Services and of subdistricts.
- **In the card: the Homepage's search form** (section 08): "พื้นที่รับผิดชอบ" and "ชื่อหน่วยบริการ", the live form's two
  fields, and "ค้นหา"; when a search narrows the list, "ดูหน่วยบริการทั้งหมด" under the button.
- One line that says what is listed ("ทั้งหมด 17 แห่ง เรียงตามชื่อ", or "พบ 3 แห่งในตำบลสะเอียบ"), then one white panel
  of rows on the page tint: kind and subdistrict, name (to its page), address, "เปิดแผนที่" (only with a place).
- **Nothing found** (`health-services-none.html`): a panel with the live words "ไม่พบหน่วยบริการตามที่ค้นหา" and
  "ดูหน่วยบริการทั้งหมด".
- The menu marks "บริการประชาชน"; the breadcrumb is หน้าแรก / บริการประชาชน / หน่วยบริการสุขภาพที่เกี่ยวข้อง.
- **Not shown yet:** the pager (seventeen live, one page), a row that is out of service.

### Health Service page `/health-services/{slug}` (accepted, H33)

- Hero, at the left: the kind as a label (not a link, as live), the name, then the facts under it: รหัสหน่วยบริการ,
  สังกัด, สถานะการให้บริการ, พื้นที่รับผิดชอบ (a link to that subdistrict's view). The live card's "ประเภทหน่วยบริการ" row
  is left out: the label over the name says it.
- **In the card: "ที่ตั้งและการติดต่อ"**: the address with the button "เปิดแผนที่", เวลาทำการ, ช่องทางติดต่อ; each only when
  filled (`health-service-maeram.html` has opening hours alone).
- "บริการที่ให้" on white, when the Health Service names Services: the catalog's cards (a sample here: no live
  Health Service names one).
- "หน่วยบริการอื่นในตำบล…" on the page tint: the other Health Services of the same subdistrict, as the
  directory's rows (new against the live site).
- **Not shown yet:** a Health Service that is closed for a time or for good (the live page puts the state by the
  name), one whose official name differs from the name shown, one in several subdistricts.

### Documents list `/documents` (accepted, H34)

- Hero, at the left: H1 "เอกสารเผยแพร่" and the live lead.
- **In the card: the filter, as the Homepage's search form**: "ประเภทเอกสาร" and "ปีงบประมาณ", and "แสดงผล"; with a
  filter on, "ดูเอกสารทั้งหมด" under the button. "ประเด็นสุขภาพ", the live form's third field, comes back when a
  Document carries a Health Topic (none does today, so the live field offers nothing to choose).
- The list on the page tint: the Announcement page's file rows, one a Document: the file's kind as a tile; Document
  Type, fiscal year, kind and size in one line; the title (to its page); "ดาวน์โหลด". Then the pager.
- **Nothing found** (`documents-none.html`): the live words "ไม่พบเอกสารตามตัวกรองที่เลือก" and "ดูเอกสารทั้งหมด".
- The menu marks "เอกสารเผยแพร่"; the Homepage's "คู่มือและแบบฟอร์ม" link comes here.
- **Not shown yet:** a row with a summary, a row whose file is unavailable ("ไฟล์ไม่พร้อมให้บริการ"), a superseded or
  expired row in the list, page 2.

### Document page `/documents/{slug}` (accepted, H34)

- Hero, at the left: the Document Type as a label, the title, then the facts the Document has (today: ปีงบประมาณ;
  also วันที่เอกสาร, เจ้าของ/แหล่งที่มา, ประเด็นสุขภาพ when filled). The live card's "ประเภทเอกสาร" row is left out: the
  label over the title says it.
- **In the card: "ไฟล์เอกสาร"**: the file's kind and size, and one button "ดาวน์โหลดเอกสาร" across the card.
- **A superseded Document** (`document-old.html`, a marked sample): "ถูกแทนที่แล้ว" under the title and, right under
  it, "เอกสารฉบับถัดไป:" with the link (the live page puts that link under the card).
- On the page tint: "<Document Type>อื่น ปีงบประมาณ <year>", up to three more Documents of the same type and year, as
  the list's rows (new against the live site).
- **Not shown yet:** a summary, an expired Document, a file that is unavailable.

### ITA list `/ita` (accepted, H35)

- Hero, centred, words alone (two drawings at its top corners from 62.5em): H1 "การประเมินคุณธรรมและความโปร่งใส (ITA)" and
  the live lead.
- The fiscal years on the page tint: **the Homepage's service cards**, one a year: "ปีงบประมาณ", the year in the
  heading's place, "ตัวชี้วัด 22 รายการ", the arrow, the ITA drawing; four tints in turn. One column on a phone, two
  from 40em, four from 62.5em (a fifth year starts a second row).
- The menu marks "ITA"; the breadcrumb is หน้าแรก / ITA.
- **Not shown yet:** no fiscal year at all ("ยังไม่มีข้อมูล ITA").

### ITA fiscal year `/ita/{year}` (accepted, H35)

- Hero, centred: H1 "ITA ปีงบประมาณ พ.ศ. 2569", the live lead, and **the fiscal years as chips**, this one marked (new
  against the live site, which goes between years through the list only).
- The year's MOITs in one white panel, the directory's rows: the MOIT's number in the icon's place, the title
  (to its page), "หลักฐาน 7 รายการ · ปรับปรุงล่าสุด 9 มี.ค. 2569".

### MOIT page `/ita/{moit}` (accepted, H35)

- Hero, centred: "ITA ปีงบประมาณ พ.ศ. 2569" as a label, "MOIT 2" over the title, then the facts: หลักฐาน, ข้อกำหนด,
  ปรับปรุงล่าสุด (when filled).
- On the page tint, from 62.5em in two columns: **"สารบัญ"** at the left, staying in view while the page scrolls
  (each Requirement's number, title and count of Evidence); below 62.5em it stands over the Requirements as a row
  of numbers that wraps. At the right **a card a Requirement**, which opens and closes as live (open at first):
  number, title, count; inside it each Sub-requirement's title and its Evidence.
- **An Evidence is a link as wide as its words**: a file with the download mark, its kind and size; a page of this
  site with "หน้าเว็บของสำนักงาน", "ข้อมูลปัจจุบัน" and an arrow; another site's page with its host name, "(เว็บไซต์ภายนอก)"
  and the mark for a new tab.
- At the foot: "ตัวชี้วัดก่อนหน้า" and "ตัวชี้วัดถัดไป" as **two short buttons**, each with the MOIT's label ("MOIT 1") and no
  title (H35: the first draft's were too long); the title is still read out.
- A MOIT with no Evidence yet (`ita-moit-1-2570.html`, the live state of fiscal year 2570) shows its Requirements'
  and Sub-requirements' titles alone, as live.
- **Not shown yet:** a file that is unavailable, an Evidence without a link, a round's label ("รอบ 6 เดือน" as a
  tag), Evidence that stands over the Requirements, a MOIT with a summary.

### Feedback `/contact/feedback` (accepted, H36)

The live page's words, fields and states, unchanged; only the look is new (H34).

- Hero, centred: H1 "ร้องเรียน ชมเชย และเสนอแนะ", the live lead, and the handling promise as a white chip with a clock
  (not in the sent state). The breadcrumb is หน้าแรก / ติดต่อเรา / the title; the menu marks nothing.
- On the page tint, from 62.5em in two columns: **the form in a white card** at the left, **"ติดต่อทางอื่น"** in a
  narrower white card at the right (telephone, opening hours, the office's address with "เปิดแผนที่", email); below
  62.5em the form first, the other ways under it.
- The form, in the live order: "ประเภทเรื่อง" as four cards that are radio buttons (icon, words, a check mark when
  chosen; two columns from 35em); the note on corruption; "รายละเอียด" with its limit; "ข้อมูลติดต่อกลับ" with three
  optional fields (three columns from 48em) and its note; the privacy note and "ส่งเรื่อง".
- **Refused** (`feedback-refused.html`): the alert "ส่งเรื่องไม่ได้" over the form, a red edge and the live message
  under each refused field. **Failed** (`feedback-failed.html`): the alert "ส่งเรื่องไม่สำเร็จ" with the office's
  telephone; what was typed stays.
- **Sent** (`feedback-sent.html`): one centred white card: "ส่งเรื่องเรียบร้อยแล้ว", the Reference number large on
  mint with "คัดลอก", the note to keep it, the handling promise, "กลับหน้าติดต่อเรา".
- The Service catalog's card "ร้องเรียน / เสนอแนะ" (the Homepage card's words) comes here.
- **Not shown yet:** the copy button's three states (the prototype has no script for it), the page without the
  office's contact details.

### Health hub `/health`, Health Reports list and page (accepted, H42)

The menu marks "ข้อมูลสุขภาพ". The live site has no Health Report today, so the list's rows and the two report
pages are **samples** (the repository's demo reports, with made-up dates and file sizes), each marked "ตัวอย่าง".

- **Health hub:** hero centred (H1, the live lead, two drawings at the top corners). On the page tint the two
  destinations as the Homepage's service cards, side by side from 40em: "ความรู้สุขภาพ" (the book drawing, blue)
  and "รายงานสุขภาพ" (the chart drawing, sage), each with its list's lead and the arrow.
- **Health Reports list:** hero centred (H1, the live lead). On the page tint the reports as the Health Service
  list's rows in one white frame: the report icon in the mint tile; the Report Type, the report date when
  there is one, and the fiscal year; the title (the row's link, an H2); the summary; the reporting period.
  With no report: the dashed card with the chart drawing and "ยังไม่มีรายงานสุขภาพ" (the live state today).
- **Health Report page:** the hero with a card, as a Document's page. At the left the Report Type in the pill,
  the H1, the summary, and the facts (report date, reporting period, fiscal year, owner or source; each only
  when set). In the card under "เอกสารรายงาน": the report Document's title as a link to its page, the file's
  kind and size, and the button "ดาวน์โหลดเอกสาร". On the page tint "รายงานสุขภาพอื่น" with the other reports'
  rows and the link to the list (new against the live page).
- Against the live pages: a row's link is its title, not the whole row; the fiscal year is in the row's line
  and not also in its tile; the facts stand in the hero and not in the card under the file.
- **Not shown yet:** a report whose Document is unavailable ("เอกสารรายงานไม่พร้อมให้บริการ"), a report with no
  detail set, page 2 of the list and a page past the last.

### The other status pages: 400, 403, 500, 503 (accepted, H41)

Asked for by the Product Owner (H40). **What the site answers today** (read in the code, 2026-12-25): a
missing address gets the site's 404 page; a failed search answers 500 on the Search page itself; any other
server error has no page of the site's (there is no `src/pages/500.astro`; Astro 7.4.14 serves one when it
exists, `astro/dist/core/app/base.js`); while the application is stopped for the night's Recovery Set the proxy
answers 503 with a plain notice; the proxy's 400 and 403 are one line of text, for addresses a browser never
sends; no public page answers 401, 403 or 429.

- **One shape for every status,** the 404 page's: no breadcrumb, the status number large in jade (for the eye
  alone), the H1, one sentence, then what the visitor can do. No page says "ขออภัย" (H39).
- **400** "คำขอไม่ถูกต้อง" and **403** "ไม่สามารถเข้าถึงหน้านี้ได้": the two outlined buttons (Homepage, Contact).
- **500** "เว็บไซต์ขัดข้องชั่วคราว": a filled button "ลองใหม่อีกครั้ง" (the same address again), the outlined
  button to the Homepage, and the office's telephone number as a link. No search form.
- **503, the proxy's notice:** a page that stands alone, since the application is stopped: no header, footer,
  font, picture or link into the site. The hero's colours as its background, the office's name, the number,
  the live notice's own heading and sentence, the telephone number. Its type is the device's own.
- **A failed search:** the nothing-found card with "ระบบค้นหาขัดข้องชั่วคราว" (the live message begins with
  "ขออภัย": dropped here, a change of words for the Product Owner to confirm) and the five places to browse.
- **The words of 400, 403 and 500 are the prototype's own,** accepted by the Product Owner (H41), with the
  failed search's message without "ขออภัย".
- **For the spec, not decided here:** which of these the site will really serve (a `500.astro` that reads
  nothing from the CMS; whether the proxy's 400 and 403 get a page); the header and footer on the 500 page
  need the menu and the Office Contact without a database read.

### Search `/search`, the 404 page and a Basic Page `/pages/{slug}` (accepted, H40)

None of them marks a menu section, as on the live site.

- **Search, every state:** hero centred with the H1 "ค้นหาข้อมูล" and **the Homepage's own search form** (up to
  640 px wide, the query in it). The lead shows in the start state alone, with two drawings at the top corners
  from 62.5em; the start state has nothing under its hero.
- **Search with results:** the eight groups as chips under the form, each with its count, the chosen one dark.
  On the page tint the count line ("พบ 85 รายการ"), then the results as **the Health Service list's rows** in one
  white frame: the kind's icon in the mint tile (the site's own icon a kind), the kind and the date, the title
  (the row's link, an H2), and the lines of text with the matched words darker. Then the lists' pager.
- **Search without results** (nothing found, a query too short; a failed search has the same shape): on the
  page tint one white card with a dashed edge, the folder drawing, the message, the hint, and for nothing found
  the five places to browse as chips.
- **The 404 page** (redrawn after H39): hero centred with no breadcrumb; **the number 404, large in jade and
  in the text's family**, over the H1 at the inner pages' ordinary size (the number is for the eye alone, hidden
  from assistive technology; the heading says it in words); the sentence, the search form (placeholder
  "คุณกำลังมองหาอะไร?") and two outlined buttons to the Homepage and to Contact. Nothing under the hero. The
  live page's label "ขออภัย" is gone (H39).
- **A Basic Page:** hero centred with the breadcrumb, the H1 and the summary; the text in the article column on
  white, as the organization page without the chips.
- Against the live pages: a result's link is its title, not the whole row; the groups stand under the form in
  the hero and not on a card with the count.
- **Not shown yet:** a group with no result, a page past the last, a failed search, a result with a status tag
  (a closed Announcement, a superseded Document, a Health Service out of service), a Basic Page with related
  Documents or without a summary.

### Contact `/contact` (accepted, H38)

The menu marks no section (the footer links here), as on the live site.

- **The hero with a card.** At the left the H1, the live lead and, under the label "โทรศัพท์", **the telephone
  number as the Homepage's own large number** (a `tel:` link). In the card, under "ที่ตั้งและการติดต่อ" (the
  Health Service page's card and words): the address with the "เปิดแผนที่" button, the opening hours, the email
  address, and the official channels when any is set (a row of chips, each to another website in a new tab,
  with the arrow; `contact-channels.html` shows two as a sample, the live page has none today).
- **The two routes** on the page tint, as the Homepage's service cards, side by side from 40em: "ร้องเรียนและ
  เสนอแนะ" (the complaint drawing, peach) to the feedback page, and "ติดต่อหน่วยบริการสุขภาพ" (the station drawing,
  sky) to the Health Service Directory. Each card is one link with its arrow; the live page's button words
  ("แจ้งเรื่องออนไลน์", "ดูหน่วยบริการสุขภาพที่เกี่ยวข้อง") are gone.
- Against the live page: the number stands out of the details card; the channels are inside the card and not a
  section of their own; no label "ติดต่อ" over the heading.
- **Not shown yet:** the page with no detail set (the hero would have no card), with one detail only.

### About `/about` and its six pages (accepted, H37)

The menu marks "เกี่ยวกับเรา" on all seven. Every one of the six pages has, under its heading, **the six pages as
chips**, its own marked (new against the live site, which goes between them through `/about` only).

- **`/about`**: hero centred (H1, the Basic Page's summary). On the page tint the six destinations as **the
  Homepage's service cards** (title, the live summary, the arrow, a drawing and a tint each; three columns from
  62.5em, two from 40em). Then, on white, the Basic Page's text in the article column.
- **`/about/organization`**: hero centred with the chips; the Basic Page's text in the article column on white.
  Its table (the holders of the office, three columns) has a rounded frame, a mint heading row and lines
  between rows, and wraps inside its cells on a phone (no sideways scroll).
- **`/about/leadership`**: the hero with a card, as a list whose newest item is in the card: at the left the
  heading, lead and chips; **in the card the head of the office** (picture, name, position). On the page tint
  the other leaders as person cards (picture, name, position, unit), two columns from 40em.
- **`/about/personnel`**: hero centred with the chips; on the page tint **one white panel a unit** (the unit's
  name, its count of people) with its people as person cards, three columns from 62.5em, two from 40em.
- **`/about/policies`, `/about/plans`, `/about/results`**: hero centred with the chips; the Documents list's rows
  on the page tint, and the pager when there is a next page (results).
- A person card: the picture in a 4:5 frame with rounded corners at the left (a mint tile with a person mark
  when there is none), the name, the position, the unit where the page gives it.
- **Not shown yet:** a person without a picture, the empty states ("ยังไม่มีข้อมูลผู้บริหาร", "ยังไม่มีข้อมูลบุคลากร",
  "ยังไม่มีเอกสาร…"), a single leader, page 2 of a list.

### Activities list `/activities` (accepted, H28)

Two earlier drafts were turned down or passed over (H21 to H25; kept in `v1-activities/` and
`v2-activities/`). This one is built from the Homepage's own parts, unchanged classes.

- **Top: the Homepage's hero**, lower (H26): the tinted band with waves, the breadcrumb at its top,
  H1 "กิจกรรม" and the lead at the left, and at the right the white card with its two drawings
  (camera, heart) holding the newest Activity: its picture whole, "ล่าสุด", date, title, "ดูกิจกรรมนี้".
  On a phone the card stands under the heading.
- **"กิจกรรมก่อนหน้านี้"** under the Homepage's section head, on white: photo cards all the same size,
  one across below 640 px, two from 640 px, three from 1000 px. The photo fills a 3:2 frame; a
  portrait picture, which is a poster, is shown whole on the mint tint. Under it: date and place, the
  title in full, and from 640 px the story's first two lines.
- Page 1 is the newest Activity and the 12 after it; the prototype has 12 in all, so its grid shows 11.
- No filter (the live list has none).

### Activity page `/activities/{slug}` (accepted, H28)

- **Top: the Homepage's hero**, lower: at the left "เผยแพร่ <date>", the title, and under the title the
  date and place of the Activity, each behind a jade rule (H26); at the right the white card with the
  two drawings, holding the lead picture whole (never cropped, at most 480 px high) and "เปิดภาพขนาดเต็ม".
  On a phone: title, date and place, picture.
- **Story:** one column on white, up to 60em wide, in the middle of the page; its lines start at the
  left (H26, H27).
- **"ภาพกิจกรรม"** with the count, under the Homepage's section head, on the page tint: 4:3 thumbnails,
  two across on a phone, three from 640 px (H24). A set of more than nine folds: eight show on a
  phone, nine from 640 px; "ดูรูปทั้งหมด (N รูป)" opens the rest and then reads "ย่อชุดภาพ" (no
  JavaScript). A photo opens in the lightbox (as live; not built here).
- **"กิจกรรมล่าสุด"** on white: four of the Homepage's small Activity cards, two across on a phone.
- **Spacing:** tighter than the Homepage's (H26): `.ah`, `.ah-white`, `.ah-tint` in `styles6.css`.
- **New against the live site:** the hero with the picture in a card; latest Activities at the foot;
  thumbnails 4:3 where live has squares.
- **Not shown yet:** captions (no photo of the three has one), "ผู้เข้าร่วม". An Activity with no date and
  place set (the poster sample) has nothing under its title.
- **Offered, not picked:** thumbnails in their own shape (a portrait photo is cropped to 4:3: 4 of the
  14 in the sample, and the poster), photo counts on the list's cards, captions.
- **Known limit:** a kept word has at most 15 characters (`src/lib/thai-title.ts`).
- **Open:** whether the News and Announcements pages, accepted with a plainer top, take this top too.

### Checks

Each page: 10 widths from 320 to 1440 with no horizontal overflow, axe-core 0 at 375 and 1440, text
at 200% at 375 and 1280, WCAG 1.4.12 spacing at 320, targets of 44 px at 375. Chromium only, run by
the session that built the pages (self-review). Not tested: Safari, Firefox, real phones, screen
readers.

## The Product Owner's decisions, in the order they were made

A line in quotation marks is the Product Owner's own typing. A line marked **Reading** or **Applied** is the session's interpretation or choice.

### 2.1 Planning round

| # | Product Owner's words | What it settles | Status |
|---|---|---|---|
| P1 | (pasted, no words of their own) the design brief, `inputs/01-design-brief.md`; then typed "เราจะเปลี่ยนแนวทางของเว็บไซต์ใหม่" | The public site's design direction changes: "Illustration-led Graphic UI", "Visually Rich, Functionally Simple", one theme shared with the Songhealth Data Center. | CURRENT as direction; several of the brief's details are superseded below (colours, font, section order). |
| P2 | "Data center: songhealth-dc.pages.dev เราตัด /dashboard ออกแล้วไม่ทำแล้ว" | The Data Center is a separate site at that address. The `/dashboard` route on Songhealth is cancelled. | CURRENT. The current documents (00 §1.3, 03, 10, DESIGN.md §8.3) still say "deferred" and are unchanged. |
| P3 | "ตามที่แนะนำทั้ง 5 ข้อ" (to Q1–Q5) | Q1: Songhealth is redesigned first, the Data Center adopts it later; shared = one token file, not components. Q3: illustrations on Service cards, Health Content cards, Quick Access, section headings and empty states; News and Activities keep real pictures; Lucide only for control icons. Q4: Claude writes the illustrations as SVG in code first; if they fall short the Product Owner supplies them. Q5: the real Service list (4–6) when the Product Owner sends it; a labelled sample set until then. | CURRENT. |
| P3b | (same answer, Q2) | Q2: the prototype shows both font sets (Noto Sans Thai; Prompt + Sarabun) and the choice is made on screen. | SUPERSEDED by H6 and H7. |
| P4 | "Q9: ตัดความว่าภาครัฐออกก่อน เราต้องการออกแบบเว็บสมัยใหม่" | The brief's "government website standards" constraint is dropped; the aim is a modern website. **Reading**, told to the Product Owner and not contradicted: WCAG 2.2 AA, the ITA and policy pages and the MOPH emblem stay under the other constraints. | CURRENT. |
| P5 | "ตามที่แนะนำทั้ง 4 ข้อ" (to Q6, Q7, Q8, Q10) | Q6: icon animation plays one short round on entering the window and on hover or focus, CSS only, off under reduced motion, no endless loop. Q8: image weight (ADR 0003, originals served) is its own feature, started alongside. Q10: the redesign is built on one integration branch and reaches `main` and Production in one Release once every page is accepted. | CURRENT. |
| P5b | (same answer, Q7) | Three Homepage prototypes A / B / C with a colour switch and a font switch; the picked one then gets a list page, a detail page and a Data Center screen; `/impeccable` and `/web-design-guidelines` run on the Product Owner's machine before the spec. | Done as far as the three prototypes. The other pages are deferred by H3. The two skills are still to run. |
| P6 | "อนุมัติ เริ่มสร้าง prototype หน้าแรกสามแบบได้เลย" | Go-ahead for prototypes only. | CURRENT (it is not an implementation approval). |

### 2.2 Homepage

| # | Product Owner's words | What it settles | Status |
|---|---|---|---|
| H1 | "B,token เดิม, และที่ยังไม่เปลี่ยนคือ การเรียงลำดับของ content หน้าเว็บ" | Variant B (light mesh-gradient header band, floating illustrated icons, wave edges, rounded cards). Current colour tokens of `src/styles/global.css`, not the brief's new greens and pastels. | CURRENT. |
| H2 | "ไม่ใช่แบบนี้ คุณเข้าใจผิดแล้ว", then in a question dialog: "ต้องเปลี่ยนลำดับ section" | The cloud session had read H1's last clause as "the order stays". It means the opposite: the Homepage's section order must change. | CURRENT. Departs from `04-homepage.md` §3 and from the brief ("the existing order stays"). |
| H3 | (same dialog) "ใช้สี token ปัจจุบัน"; "ยังไม่ต้อง แก้หน้าแรกก่อน" | Confirms the current tokens. Other pages are not wanted yet: Homepage first. | CURRENT. `build2.mjs` (B's list page, article page, Data Center screen) is parked, not reviewed. |
| H4 | "ยังไม่ถูกใจ มีไอเดียเสนออีกไหม แต่ ผู้บริหารต้องลำดับ 1" | Three plain re-orderings (`build3.mjs`, each with Leadership at the end) were rejected. Leadership is the Homepage's first section. | CURRENT. The three orders are SUPERSEDED. |
| — | (no verdict given) | Three compositions with Leadership first (`build4.mjs`: in the hero; paired sections; three chapters). The Product Owner did not pick one; the pasted document below replaced them. | SUPERSEDED, never chosen. |
| — | (pasted, no words of their own) `inputs/03-homepage-layout-people-and-care.md` | A twelve-section layout proposal, author not stated. **Reading:** a proposal to build and judge, not a decision; the cloud session built it as `build5.mjs` and asked which parts stand. | Input only. H5, H8–H12 say which parts stand. |
| H5 | "ผู้บริหารลำดับ 1 ส่วนหัวสีอ่อน, ตัดส่วน หน่วยบริการสุขภาพในอำเภอสอง ออกเพราะซ้ำซ้อนในหน้าแรก , ดูดีขึ้นเลย" | Leadership first (**Applied:** a compact strip right under the hero). The hero is light, not the document's deep green. The Health Service Discovery section is cut from the Homepage as a duplicate. This layout is the one liked. | CURRENT. Leadership's place and the cut both depart from `04-homepage.md` §3. |
| H6 | "ฟอนต์ ยังไม่โอเคนะ มีแนะนำอีกไหม" | Neither Noto Sans Thai nor Prompt + Sarabun is accepted. | CURRENT (as a rejection). |
| H7 | "เลือกข้อ 5" | Set 5 of the seven shown: Mitr for headings, Anuphan for text. **Applied:** Mitr 500 for headings and titles, 600 for large numbers; Anuphan 400–700. | CURRENT. Both OFL-1.1. To the spec: new self-hosted font assets replacing Noto Sans Thai; the Data Center takes the same pair (P3 Q1). |
| H8 | "ตามที่แนะนำ" (to three open points) | The cloud session had stated a recommendation for the first point only. Point 1, as recommended: the Data Center has one entry, in Quick Access, not in Services. | CURRENT. |
| H8b | (same answer) | **Applied, the cloud session's own choice, told to the Product Owner as such and reversible:** the Contact section has no map and no stand-in picture (as `04-homepage.md` §11 already says), only the link that opens the map; the footer loses the two columns that had no real links. | CURRENT by default; not objected to in three later rounds, never confirmed in words. |
| H9 | "ที่อยู่ ก็ซ้ำซ้อนในหน้าแรกหลายจุด" | The office's address must not repeat on the Homepage. **Applied:** the address and the telephone number appear once, in the Contact section; the footer has neither; the sample Service card "ติดต่อสำนักงาน" was swapped for another sample; the office name above the hero headline is visually hidden but stays the page's `h1`. | CURRENT. Where the one copy stays (Contact, not the footer) is the cloud session's choice; the Product Owner then built on it in H11. |
| H10 | "link สำหรับ social media ละ ? ควรอยู่ตรงไหนดี" | A question. The cloud session proposed a row in the footer. | SUPERSEDED by H11. |
| H11 | "ควรอยู่ตรง ติดต่อสำนักงาน ไหม ?" then "ใช้ตำแหน่งนี้ มี Facebook Page อย่างเดียว ไม่ต้องใส่ border" | The social link sits in the Homepage's Contact section. The office has one official channel: a Facebook Page. No border. **Reading** of "border", told to the Product Owner: neither the pill outline around the link nor the divider above the row, so Facebook is one plain row like the e-mail row. | CURRENT. This is v8, the state of this folder. |

| H12 | "ใช่ ต้องการทำต่อ และให้สามารถ remote ได้" (2026-12-24, local session) | The work moved from the cloud session to the Product Owner's machine; this folder is the one working copy. | CURRENT. |
| H13 | "ตามที่แนะนำ แล้วเดี๋ยวค่อยออกแบบหน้าอื่นๆต่อ" (to: review v8 with `/impeccable` and `/web-design-guidelines`, then make v9 with the telephone number in Anuphan) | v9 is made (section 2.4). Open item 7 is settled for the telephone number. The other pages are designed after the Homepage. | CURRENT. Not a Visual Sign-off. |
| H14 | "การ์ดบริการ,ข่าวนำ แบบเดิม เพราะเราอาจจะมีแนวนอนมาก็ได้" (to the two switches of v9) | Service cards and the lead News item stay as in v8. The reason given: a landscape picture may come too, so the lead's frame must take both shapes. | CURRENT. The two alternatives are SUPERSEDED and removed. The same message did not answer the Visual Sign-off question. |
| H15 | "ความรู้สุขภาพ เอารูปออกเลยแสดงเฉพาะข้อความ" | The Health Content cards on the Homepage have no illustration; this narrows P3 Q3. **Applied:** two columns, each card with the topic, the title and the article's own summary (live text); on a phone the topic and the title only. | CURRENT. |
| H16 | "เห็นด้วย B" (to: B with the closing date, section 2.6) | Announcements are two groups, "รับสมัครงานและประกาศทั่วไป" and "จัดซื้อจัดจ้าง", each with its closing date where one is set. Agreed with it: `/announcements` gets a filter by type when that page is designed, and staff enter closing dates. **Applied:** three rows a group; a group with nothing current is left out and the other takes the full width; no subline. | CURRENT. Departs from today's single list. |
| H17 | "เห็นด้วย" (to: "ตัดปุ่ม "จัดซื้อจัดจ้าง" ที่ซ้ำ ให้หน้าแรกผ่าน Visual Sign-off แล้วเริ่มหน้าข่าวเลยไหมครับ") | **The Homepage has its Visual Sign-off (v9, 2026-12-24).** Quick Access keeps three: ITA, คลังเอกสาร, Songhealth Data Center. Next, as prototypes: the News list and a News page, then the Announcements list with a filter by type. As told to the Product Owner when asking, the sign-off takes this look as the pattern of the other pages; it does not start work on the real site. | CURRENT. |
| H18 | "ตามที่แนะนำ อันนี้เราคุยหน้าแรกกันเสร็จแล้วหรอ ?" (to: "ให้ใช้แบบ A กับหน้ารายการข่าว ยึดหน้าอ่านข่าวตามนี้ แล้วเริ่ม prototype หน้ารายการประกาศที่มีตัวกรองตามประเภทเลยไหมครับ") | **News list: A, picture cards. News page: as shown (2.7).** Next: the Announcements list with a filter by type. The Product Owner also asked whether the Homepage is finished: answered that its look is (H17), that it reopens on their word, and that four content items are still theirs to give (Service list, Facebook Page, hero copy, Quick Access labels). | CURRENT. |
| H19 | "ตามที่แนะนำ และมีคำถาม เราไม่ได้อัพเดทเอกสารหรอ ? ว่าเราจะเอา frontend design อย่างไรในแต่ละหน้า" (to: "ให้ใช้หน้ารายการประกาศกับลิงก์ "ดูทั้งหมด" ตามที่เสนอ แล้วเริ่ม prototype หน้าอ่านประกาศเลยไหมครับ") | **Announcements list as shown (2.8), and the Homepage's two "ดูทั้งหมด" links as proposed there.** Next: the Announcement page. The question led to `PAGES.md`, the design of each page in one place; `DESIGN.md` stays unchanged under the gate. | CURRENT. |
| H20 | "ตามที่แนะนำ" (to: "ให้ใช้หน้าอ่านประกาศตามร่างนี้ แล้วเริ่ม prototype หน้ากิจกรรมเลยไหมครับ") | **Announcement page as shown (2.9).** Next: the Activities list and an Activity page with its photo set. | CURRENT. |
| H21 | "ฉันคิดว่ามันดีกว่านี้ได้อีกนะ"; then, asked which pages and what: "เฉพาะหน้ากิจกรรม" and "ภาพยังไม่เด่น, ดูเรียบเหมือนเทมเพลต" | **The first draft of the Activities pages is turned down.** Only those pages: the News and Announcements pages stand. Second draft (2.10): the newest Activity as one large tile, and an Activity's page opening with its photos on the Homepage's tinted band. | SUPERSEDED by H22. |
| H22 | "ถ้าแบบนี้นะ แบบเดิมดีกว่าเยอะเลย" (on the second draft of the Activities pages) | **The second draft is turned down; the first stands as the base.** What the Product Owner wants bettered in the first is still open: the two answers of H21 were picked from options the session wrote, and the redesign built on them missed. **Reading:** the calm, even pages are liked; a change to them should be small and named by the Product Owner. | CURRENT. |
| H23 | "รูปย่อในชุดภาพ" and, typed, "ลองเสนอไอเดียเพิ่มเติมด้วย" (asked which spot of the first draft to better, its structure staying) | **The spot is the thumbnails of an Activity's photo set**, and the Product Owner wants further ideas offered. Three ways are built behind a switch on the Activity pages: A four to a row (the first draft), B three to a row with a larger heading, C the first photo large. | SUPERSEDED by H24. |
| H24 | "ตามที่แนะนำ" (the recommendation was B), and "ใช้ธีมเดียวกับหน้าแรกอยู่ไหม ?" | **The photo set is B:** three to a row from 1000 px, larger, under a heading the size of the Homepage's sections; the switch is removed. None of the four further ideas (portrait photos uncropped, photo counts on the list's cards, photo cards at the foot, captions) was picked. **The question** was answered from the files: the inner pages carry the Homepage's stylesheet, fonts, header and footer, and their own rules use its tokens only; what they carry less of is its decoration (see 2.11). | CURRENT. Whether the Activities pages are accepted is not yet said. |
| H25 | "ลองใช้รูปแบบเดียวกับหน้าแรกอีก 1 ชุด" (after the answer that the inner pages share the Homepage's theme but carry less of its decoration) | **A second set of the Activities pages, on the Homepage's own parts**, beside the standing set, to compare (2.12). Read as: the Activities pages only, one more set. | Answered by H26: liked, with changes. |
| H26 | "สวยนะ แต่ช่องว่างเยอะไปหน่อย", and of an Activity's page: the article in two columns (the story, and the date and place) "ควรปรับเป็น 1 คอลัมน์ คือเนื้อหา ส่วน วันที่/สถานที่ ควรย้ายไปอยู่ล่างของ หัวข้อ กิจกรรม" | **The set on the Homepage's parts is liked.** Three changes: less empty space; the story in one column; the date and place under the title. Done in 2.12. | CURRENT. The Product Owner has not yet said in words that this set replaces the standing one, nor whether the News and Announcements pages follow. |
| H27 | "จัดเนื้อหาให้อยู่ตรงกลาง" (after hearing the story is one column up to about 960 px wide) | **The story's column stands in the middle of the page.** Read as: the column is centred; its lines still start at the left. | CURRENT. |
| H28 | "โอเค ตามที่แนะนำ" (the recommendation: use the set on the Homepage's parts as the design of the Activities pages, and run the checks still owed) | **The Activities list and the Activity page are accepted, as the set on the Homepage's parts** (2.12, with H26 and H27). It now builds under the usual names (`activities.html`, `activity-photos.html`, `activity-square.html`, `activity-poster.html`); the earlier sets are in `v1-activities/` and `v2-activities/`. | CURRENT. Not answered (the message that asked gave no recommendation for it): whether the News and Announcements pages, accepted earlier with a plainer top, are redrawn the same way. |
| H29 | "ปรับแนวทาง designs กับก่อนหน้า Activities นี้ด้วย Annoucement, News เป็นต้น และรวมถึงหน้าอื่นๆที่ยังไม่ได้แก้ไข ปรับปรุง รอตามขั้นตอนต่อไป" | **The pages accepted before the Activities pages (News list, News page, Announcements list, Announcement page) are redrawn on the Homepage's parts, as the Activities pages are; every page still to come starts that way, in its turn.** Supersedes the plainer tops accepted in H18 to H20 (kept in `v1-news-announcements/`). | CURRENT; the redrawn pages (2.13) are shown, not yet accepted. |
| H30 | "ใช้แบบใหม่" (2026-12-25, to "ตกลงใช้หน้าข่าวและหน้าประกาศแบบใหม่นี้แทนแบบเดิมไหม", after the screenshots and the recommendation to go on with Health Content and Health News) | **The redrawn News list, News page, Announcements list and Announcement page are accepted** in place of the versions of H18 to H20 (kept in `v1-news-announcements/`). Next in order: the Health Content list and page, and Health News. |
| H31 | "ตามที่แนะนำ" (2026-12-25, to "ตกลงใช้หน้าข่าวสุขภาพ หน้ารายการความรู้สุขภาพ และหน้ารายละเอียดความรู้สุขภาพตามร่างนี้ไหม", with the recommendation "ตกลงใช้ 3 หน้านี้ตามร่าง แล้วให้ผมทำหน้าบริการประชาชนเป็นลำดับถัดไป") | **Health News, the Health Content list and the Health Content page are accepted as drafted (2.14).** Next: the Services pages. |
| H32 | "ตามที่แนะนำ และในส่วนของที่คุณทำตัวอย่างมา ฉันชอบเลย 1.ตรวจสอบสิทธิหลักประกันสุขภาพ 2.ร้องเรียน (ซึ่งเรามีอยู่แล้วในระบบ)" (2026-12-25, to "ตกลงใช้หน้ารายการบริการและหน้ารายละเอียดบริการตามร่างนี้ไหม", with the recommendation to accept the Service pages and go on with the Health Service pages) | **The Service catalog and the Service page are accepted as drafted (2.15).** Next: the Health Service Directory and a Health Service's page. **Two of the sample Services please the PO as real ones:** "ตรวจสอบสิทธิหลักประกันสุขภาพ" and "ร้องเรียน", the second already in the system. My reading, not yet confirmed: "ร้องเรียน" is the site's own feedback page (`/contact/feedback`), not the sample "ร้องเรียนผลิตภัณฑ์สุขภาพ"; whether it becomes a Service entry or stays a link is open. The real list of four to six Services is still the PO's. |
| H33 | "ตามที่แนะนำ" (2026-12-25, to two questions: whether the Health Service pages are accepted as drafted, with the recommendation to accept them and go on with the Documents pages; and whether "ร้องเรียน" means the site's own feedback page, which had no recommendation) | **The Health Service Directory and the Health Service page are accepted as drafted (2.16).** Next: the Documents list and a Document's page. The second question carried no recommendation, so it is **not answered** and is asked again. |
| H34 | "ตามที่แนะนำ แต่ ร้องเรียน หมายความว่ามีในระบบ แต่ยังไม่ได้นำมา redesign สรุปคือต้องนำมาปรับใช้ design ใหม่นี้" (2026-12-25, to two recommendations: accept the Documents pages and go on with the ITA pages; "ร้องเรียน" as one Service card that goes to the site's own feedback page, no new page) | **The Documents list and the Document page are accepted as drafted (2.17).** Next: the ITA pages. **"ร้องเรียน" is the site's own feedback page (`/contact/feedback`)**: it exists and has not been redrawn, so it is redrawn in this look, and the Service catalog's card goes to it. It was already in the list under Contact; it is drawn right after the ITA pages (the order is my reading: the PO named no order). |
| H35 | "ตามที่แนะนำ แต่ขอปรับในส่วนของ ปุ่ม pagination มันยาวเกินไป" (2026-12-25, to the recommendation: accept the three ITA pages and go on with the feedback page) | **The ITA list, the fiscal year's page and the MOIT page are accepted as drafted (2.18), with one change: the pagination buttons are too long.** My reading, not confirmed: the links to the MOIT before and after at the MOIT page's foot, which ran half the page wide each with the whole title. They are now two short buttons (the words and "MOIT 1"; the title is read out only). The lists' pager ("หน้า 1", "หน้าถัดไป") is unchanged until the PO says it was meant. Next: the feedback page. |
| H36 | "ตามที่แนะนำ" (2026-12-25, to the recommendation: accept the feedback page as drafted and the MOIT page's short before and after buttons, then go on with the About pages) | **The feedback page is accepted as drafted (2.19), and the MOIT page's two short buttons stand.** Next: the seven About pages. |
| H37 | "ตามที่แนะนำ" (2026-12-25, to the recommendation: accept the seven About pages as drafted, then go on with the Contact page) | **The seven About pages are accepted as drafted (2.20).** Next: the Contact page. |
| H38 | "โอเค" (2026-12-25, to the recommendation: accept the Contact page as drafted, then go on with Search, the 404 page and the Basic Pages) | **The Contact page is accepted as drafted (2.21).** Next: Search, the 404 page and the Basic Pages. |
| H39 | "คำว่า ขออภัย ไม่โอเคเลย ช่วยเปลี่ยนดีไซต์ให้เหมาะสมด้วย" (2026-12-25, on the first draft of Search, the 404 page and the Basic Pages) | **The 404 page's label "ขออภัย" is not accepted: the page's head is redrawn without it.** My reading (not yet confirmed): the pill over the heading was meant; the redraw puts the number 404 there. Search and the Basic Pages: no word yet. |
| H40 | "โอเค ดูดี แต่ตอนนี้มีแค่ 404 แต่ 4xx, 5xx อื่นๆยังไม่มี" (2026-12-25, to the recommendation: accept the redrawn 404 page with Search and the Basic Pages as drafted, then the three Health pages) | **The redrawn 404 page, Search and the Basic Pages are accepted (2.22).** New ask: pages for the other 4xx and 5xx statuses (2.23), before the three Health pages. My reading: "โอเค" answers the whole recommendation; "ดูดี" is said of the 404 page. |
| H41 | "ตามที่แนะนำ" (2026-12-25, to the recommendation: accept the five status pages as drafted with their drafted words, drop "ขออภัย" from the failed search's message, then the three Health pages) | **The status pages 400, 403, 500, 503 and the failed search are accepted as drafted, with their words (2.23); the failed search's message loses "ขออภัย".** Next: the Health hub and the Health Reports list and page. |
| H42 | "ตามที่แนะนำ" (2026-12-25, to the recommendation: accept the Health hub and the Health Reports list and page as drafted, then a list of what is still open across the whole prototype before the next step is decided) | **The Health hub and the Health Reports list and page are accepted as drafted (2.24). Every page has an accepted prototype.** Next: the list of open points, for the Product Owner's decision on the next step. |
| H43 | "ตามที่แนะนำ" (2026-12-25, to the question: do you give the Visual Sign-off to the whole set of inner pages, and may I create the redesign's spec as an issue in the project's GitHub) | **Visual Sign-off for every inner page as accepted page by page (H28 to H42). The spec of the redesign may be written and created as a GitHub issue; no code changes yet.** The issue holds descriptions only: no prototype file, screenshot or staff data (the repository is public). |



### 2.4 v9 (2026-12-24, local session): what changed from v8, and why

The v8 sources are in `v8/`, its page is `out/songhealth-home-layout-v8.html`. The review was
self-review: a design reading and a browser measurement, by two agents that did not see each other's
result. Provable defects are fixed; `verify9.cjs` measures them again, `check5.cjs` runs ten widths.

- **Asked for:** telephone number in Anuphan. **Applied:** the date tiles' day too, for the same slashed zero.
- **Text size:** breakpoints in em, text in rem, date tile and columns in rem. At a 32 px browser text size v8's header covered the window (1,217 px); now 78 px.
- **Hero:** the headline and "อ่านรายละเอียด" no longer break at 1,000 to 1,240 px; line height 1.25; the search placeholder is "ค้นหาในเว็บไซต์" (the old one was cut on phones).
- **Header:** two-line office name at 320 px without the subline, menu scrolls on a short window, marks the current page, and closes with Escape, an outside click or focus leaving (a small script, as the live site has).
- **Thai titles:** the site's `src/lib/thai-title.ts` rule, with nine words added here: เจ้าพนักงาน, อ่านรายละเอียด, พระบรมราชินีนาถ, พระบรมราชชนนี, บรมราชชนนี, พันปีหลวง, ระดับสี, (รายวัน), สิ่งก่อสร้าง. Candidates for the site's list.
- **Full titles:** News and Activities titles are no longer cut to two lines (royal names were cut mid-word). **Applied, a layout change:** the four small Activities are rows on a phone.
- **Others:** focus ring inside the Announcement rows; targets at least 44 px high; item titles are `h3` in every section; News on white, so Services and News no longer share one ground; Data Center marked as another site; print shows every illustration; Anuphan 700 not embedded.

Known and not fixable here: two live Activities (`news-401`, `news-402`) have the same date and full
title, which needs an edit in the Admin; the live Announcements list has no filter by type, so
Quick Access "จัดซื้อจัดจ้าง" opens the whole list.

Two alternatives were shown as switches and declined (H14), then removed: `calm`
(Service cards: three soft tints, no wave, aligned titles and arrows) and `poster` (the lead News
item shows its poster whole beside its title).

### 2.5 The Homepage's sections (v8 and v9)

Header (sticky) → hero (light; headline, search, one Featured card) → Leadership strip → Services
(six cards) → News → Announcements → Health Content → Activities → Quick Access (four) → Contact
(telephone and two buttons; a card with address + map link, e-mail, hours, Facebook) → footer (logo
and name, main menu, three links). No Health Service Discovery section.

### 2.6 Announcements: why two groups (settled by H16)

The Product Owner asked "ในส่วนของ ประกาศ มีเสนอแนวทางปรับปรุงไหม ?" (2026-12-24). The page then
showed today's layout, A (one list: title first, type and closing date under it) and B (two groups:
recruitment and general, procurement). Recommended: B with the closing date. Facts from the live
list that day, its first page of 20: 15 procurement, 3 recruitment, 2 general; none shows an open or
closed status, so none leaves the Homepage by itself; six procurement notices carry 22 Sep 2568,
which would fill a four-row list. The e-GP feature under discussion adds more. B's "ดูทั้งหมด" needs a
filter by type on `/announcements`, which does not exist yet.

### 2.7 The News pages (2026-12-24; accepted as shown, list variant A: H18)

Built by `build6.mjs` with `styles6.css` on the Homepage's parts; real News read from the live site into
`content3.json`. Output: `out/news-list.html` (switch A/B) and `out/news-{portrait,text,landscape,square}.html`.

- **List, two variants from 640 px up.** A: picture cards, three across, each picture whole in a 4:3 frame.
  B: rows, two across, pictures cropped square. A phone shows rows in both. Recommended to the Product
  Owner: A, as it shows portrait and landscape pictures whole, like the lead News of the Homepage (H14).
- **News page follows its picture's shape.** Portrait or square (width/height under 1.2): picture on the left, title
  and text on the right from 1000 px. Landscape: picture at full content width under the title. The
  reading order is always title, picture, text.
- **A story that is only a poster** has the latest News beside the picture, in place of an empty column.
- **Inner pages' footer** carries the telephone number and hours (answers open item 9, to be confirmed).
- **Not in the prototype:** the lightbox ("เปิดภาพขนาดเต็ม" opens the live page), page 2 of the list, the
  `/news/health` view, the summary under the title (none of the four stories has one).
- **Homepage touched after its sign-off:** "ประจำวันที่" is now a kept word, which moves a line break in the
  two PM2.5 rows. The signed-off file is kept unchanged as `out/songhealth-home-v9-signed-off.html`.
- **Checks:** 10 widths 320 to 1440 with no overflow, axe 0 at 375 and 1440, 200% text at 375 and 1280,
  1.4.12 spacing at 320, targets at least 44 px at 375. Chromium only; self-review.

### 2.8 The Announcements list (2026-12-24; accepted as shown: H19)

Built by `build6.mjs`: `out/announcements.html`, `-2` (page 2), `-recruitment`, `-procurement`, `-general`.
Data in `content4.json`: the 25 live Announcements (20 procurement, 3 recruitment, 2 general).

- **Filter:** links as chips, one per type, each view its own address. A type with nothing published is
  not offered (the rule the other filters follow, `05`). The type stands on each row only under "ทั้งหมด".
- **Rows:** the Homepage's rows in one white panel, titles never cut. The order is the live site's:
  current ones first, then the closed, each newest first; 20 to a page.
- **States:** "เปิดอยู่" with "ปิดรับ <date>", and "ปิดแล้ว" with an outlined date tile. Both are samples: no live
  Announcement has a closing date.
- **Homepage links, proposed:** the procurement group's "ดูทั้งหมด" opens the procurement view; the other
  group's opens the full list, since that group holds two types.
- **Checks:** as in 2.7, no overflow and axe 0. Chromium only; self-review.
- **Live content to fix in the Admin:** one procurement Announcement's title is cut short.

### 2.9 The Announcement page (2026-12-24; accepted as shown: H20)

`out/announcement-open.html` (recruitment, two files, sample dates) and `out/announcement-file.html`
(procurement, one file). Its parts are in `PAGES.md`. All 25 live Announcements have one or two PDFs
and no text, so the files lead the page. Checks as in 2.7: no overflow, axe 0.

### 2.10 The Activities list and the Activity page: the first draft (superseded by 2.12, H28)

`out/activities.html`, `activity-photos.html` (4:3 lead, 14 photos), `activity-square.html`,
`activity-poster.html`; data in `content5.json`. Parts in `PAGES.md`. The second draft (large first tile,
photo counts, a five-photo opening set on a tinted band) was turned down (H22); its builder, styles, pages
and screenshots are in `v2-activities/`. After the restore the first draft's screenshots at 1440 and 375
are byte-identical to those sent before. Checks as in 2.7: no overflow, axe 0.

### 2.11 One theme: what the inner pages share with the Homepage (asked in H24)

Read from the files on 2026-12-24. `build6.mjs` writes every inner page with the Homepage's stylesheet
(`styles5.css`), its fonts, its header and its footer's parts, then `styles6.css`. In `styles6.css` every
colour is a token of the Homepage (`var(--…)`) or white, and every font is `--fh` (Mitr) or `--fb` (Anuphan).
The difference is in decoration, not in theme: the Homepage has the illustrated hero and tinted sections;
a list page has one smaller tinted band with waves and one small drawing; a page of one item (News,
Announcement, Activity) has only a faint tint at its top and no drawing.

### 2.12 The Activities pages on the Homepage's own parts (2026-12-24; accepted, H28)

`out/activities.html`, `activity-photos.html`, `activity-square.html`, `activity-poster.html` (shown to the
Product Owner as `activities-home.html` and `activity-home-*.html`, beside the set of 2.10, now in `v1-activities/`). The classes are the Homepage's,
unchanged: the hero (`.hero`, `.hero-grid`, the white `.ft-card` with its two drawings, the waves), the section
head (`.sh`), the small Activity card (`.act`). Differs from the second draft that H22 turned down: no tile with
words on a photo, no photo mosaic, nothing lying over a band's edge.

- **List:** the hero holds "กิจกรรม" and its lead at the left and the newest Activity in the white card at the
  right ("ล่าสุด", date, title, "ดูกิจกรรมนี้"); under it, on white, "กิจกรรมก่อนหน้านี้" as the standing set's cards.
  With the prototype's 12 items the grid has 11, so its last row is short; the site would show 1 + 12.
- **Activity page:** the hero holds the date of publication, the title and under it the date and place of
  the Activity (H26) at the left, and the lead picture, whole, in the white card at the right; then the story
  in one column on white (H26; up to 60em wide, in the middle of the page, H27); "ภาพกิจกรรม" on the page tint
  (the photo set of H24); four latest Activities as the Homepage's small cards on white.

- **Spacing (H26):** the hero's lower padding, its waves and the sections' padding are smaller than the
  Homepage's (`.ah`, `.ah-white`, `.ah-tint` in `styles6.css`); the picture in the card is at most 480 px high.
  The 14-photo page at 1440 px went from 3444 px to 3174 px high.

- **Checks on the accepted set (2026-12-25, Chromium, self-review):** ten widths 320 to 1440, no overflow,
  axe 0 at 375 and 1440, on all four pages; 200% text at 375 and 1280 and WCAG 1.4.12 spacing at 320: the page
  never scrolls sideways, and the only elements past the edge are the breadcrumb's last item (an ellipsis by
  design); no target under 44 px; headings H1, H2, H3 in order (the list's card titles became H3 for that).
  The ten-width run was before the H3 change; the 200%, spacing, target and heading run was after it.

### 2.13 The News and Announcements pages on the Homepage's parts (2026-12-25; accepted, H30)

One helper in `build6.mjs` (`hero`) now opens every inner page: the Homepage's hero with the breadcrumb at its
top, words at the left and the white card with two drawings at the right; with nothing for a card, the
Homepage's hero without a Featured item (one centred column, four drawings around it from 1000 px).

- **News list:** H1, lead and the two views as chips at the left; the newest News in the card ("ล่าสุด", date,
  title, "อ่านรายละเอียด"); "ข่าวก่อนหน้านี้" as the accepted picture cards (H18's A; the rows variant B and its
  switch are removed).
- **News page:** date, title and health topics at the left; the picture whole in the card, a portrait poster up
  to 620 px high (it has words to read) and then the title starts at the top of its column; the body, when
  there is one, in one centred column; "ภาพเพิ่มเติม" on the page tint; four latest News as small cards, their
  pictures uncropped.
- **Announcements list:** no picture, so the centred hero: H1, lead, the type filter as chips; the accepted rows
  in one panel under it, on the page tint.
- **Announcement page:** type chip, title, state and dates under the title at the left; the files with their
  download buttons in the card; the same type's other Announcements under it.

- **Checks on the twelve redrawn pages (2026-12-25, Chromium, self-review):** `round7.cjs`: ten widths 320 to
  1440, no overflow, axe 0 at 375 and 1440, no target under 44 px, headings in order. 200% text at 375 and 1280
  and WCAG 1.4.12 spacing at 320: the page never scrolls sideways; past the edge only the breadcrumb's last
  item (an ellipsis by design) and, found and fixed, the News list's H1, whose kept word "ประชาสัมพันธ์" was cut
  at 200% on a phone (a kept word of the large heading may now break below 640 px; rechecked on the three lists).
  Seven screenshots read (1440: News list, three News pages, Announcements list, both Announcement pages; 375:
  a News page and an Announcement page).

### 2.14 Health News, the Health Content list and a Health Content page (2026-12-25; accepted, H31)

Live content read as a visitor on 2026-12-25 (`collect7.cjs`, `collect7b.cjs` → `content7.json`): `/news/health`
has twelve News to a page, every one with a picture, and offers one Health Topic ("ฝุ่น PM 2.5");
`/health/content` has seven Health Content, **none with a picture**, each with one Health Topic, a summary, a
body (headings, paragraphs, lists) and a source; all seven carry the same publication date.

- **Health News `news-health.html`:** the News list's page (hero with the newest in the card, "ข่าวสุขภาพก่อนหน้านี้"
  as picture cards, the pager). The chips "ข่าวทั้งหมด / ข่าวสุขภาพ" stay, "ข่าวสุขภาพ" chosen; a second row under the
  label "ประเด็นสุขภาพ" narrows to one Health Topic (the live page's select, as links). A card names its Health
  Topic after the date, as live.
- **Health Content list `health-content.html`** and one file per Health Topic (`health-content-<topic>.html`):
  the hero without a card (nothing has a picture; the Homepage shows Health Content as text, PO 2026-12-24),
  the Health Topics as chips (the live page's select), then the Homepage's text cards, two across from 768 px,
  each with its topic, date, title and summary (the summary at every width here).
- **Health Content page `health-<slug>.html`** (seven): the hero without a card: "เผยแพร่ <date>", the title, the
  summary, the Health Topic as a chip to its view; the body in one centred column with "แหล่งที่มา" under a rule;
  "ความรู้สุขภาพอื่น" with two text cards (new against the live site).
- **Not shown:** a Health Content with a picture (the model has the field; it would take the News page's hero
  with the picture in the card), "ทบทวนล่าสุด" (no live item has the date), page 2 of either list, a topic with
  nothing published (not offered, as live).

- **Checks on the Health pages (2026-12-25, Chromium, self-review):** `round7.cjs` on `news-health`,
  `health-content`, `health-content-pm25`, `health-pm25`, `health-dengue`, `health-mental-health`,
  `health-health-products` (and `announcements` again, for the centred hero's new width limit): ten widths 320
  to 1440, no overflow, axe 0 at 375 and 1440, no target under 44 px, headings in order. 200% text at 375 and
  1280 and WCAG 1.4.12 spacing at 320 on the same seven: the page never scrolls sideways; past the edge only the
  breadcrumb's last item. Found in the first draft and fixed: the list's cards were H3 under the H1 (now H2);
  the two lower drawings stood under the eight chips (two drawings now, and centred words at most
  `min(54rem, 66vw)` wide from 1000 px); the titles broke inside "รู้ตัวเลข" and "เช็กเลข" (both added to the
  prototype's kept words in `build5.mjs`; the site's `KEPT_WORDS` would need them). Not checked: the other
  six topic views and four Health Content pages (same template).

### 2.15 The Service catalog and a Service page (2026-12-25; accepted, H32)

Read as a visitor on 2026-12-25 (`collect8.cjs`): **the live site has no Service**; `/services` answers
"ยังไม่มีข้อมูลบริการ" with its two links and an empty category filter. Every Service in the prototype is therefore a
sample, marked "ตัวอย่าง" (five in the catalog, two with a page), written only to try the layout; the PO still owes
the real list. The Health Services a sample names are live ones (`collect9.cjs` → `content9.json`: seventeen
Health Services, eight subdistricts). Fields, labels and order follow `src/pages/services/[slug].astro`; the four
"ผู้ให้บริการ" sentences are `OWNERSHIP_LABELS`. The design is in `PAGES.md`.

Against the live pages: the category filter is chips (a select today); a Service's card shows the Service
Category; the Service page's card drops its "หมวดบริการ" row (the chip says it); related Documents and Health
Services stand in their own sections under the Homepage's heads.

- **Checks on the Service pages (2026-12-25, Chromium, self-review):** `round7.cjs` on `services`,
  `services-empty`, `services-prevention`, `service-vaccine`, `service-rights`: ten widths 320 to 1440, no
  overflow, axe 0 at 375 and 1440, headings in order. 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on
  `services`, `services-empty`, `service-vaccine`, `service-rights`: the page never scrolls sideways; past the
  edge only the breadcrumb's last item. Found in the draft and fixed, each rechecked: a Health Service's name
  was a 29 px target (44 px now, by padding, so the name still wraps as text); the card's corner drawing covered
  its last line (room added under it); at 200% on a phone the link "ค้นหาหน่วยบริการสุขภาพที่เกี่ยวข้อง" passed the edge
  (it wraps now). Not checked: the other two category views.

### 2.16 The Health Service Directory and a Health Service's page (2026-12-25; accepted, H33)

Read as a visitor on 2026-12-25 (`collect9.cjs`, `collect9b.cjs` → `content9.json`): seventeen Health Services in
eight subdistricts, by name, one page; the live form has two fields (subdistrict, name); three pages read
(โรงพยาบาลสอง, รพ.สต.หัวเมือง, สถานบริการสาธารณสุขชุมชนแม่แรม, the last with opening hours only and no place). No live
Health Service names a Service, so "บริการที่ให้" on the hospital's page is a sample, marked. The design is in
`PAGES.md`. Against the live pages: the search form is the Homepage's, in the hero's card; the page's facts
stand under the name and its place in the card; the other Health Services of the subdistrict are new.

- **Checks (Chromium, self-review):** `round7.cjs` on `health-services`, `health-service-hospital`,
  `health-service-maeram`, `health-services-none`: ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440,
  no target under 44 px, headings in order; 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on the same four:
  the page never scrolls sideways; past the edge only the breadcrumb's last item. Found and fixed: a Health
  Service's name broke inside "สุขภาพ" on a phone ("ส่งเสริมสุขภาพ", "โรงพยาบาล" and "สุขภาพ" added to the prototype's
  kept words; the site's `KEPT_WORDS` would need them), then the list and the hospital's page checked again at
  ten widths. Not checked: the eight subdistrict views, `health-service-huamueang`.

### 2.17 The Documents list and a Document's page (2026-12-25; accepted, H34)

Read as a visitor on 2026-12-25 (`collect10.cjs` → `content10.json`): the list's first page, twenty Documents, all
PDF, each with a Document Type and a fiscal year, none with a summary, a document date, an owner or a status; the
form offers four Document Types and four fiscal years and no Health Topic; a "หน้าถัดไป" link. The design is in
`PAGES.md`. Against the live pages: the filter is the Homepage's form in the hero's card, without the Health
Topic field while it offers nothing; the Document's file is the hero's card; the link to the next version stands
under the title; more Documents of the same type and year are new. The superseded Document is a sample, marked.

- **Checks (Chromium, self-review):** `round7.cjs` on `documents`, `document-plan`, `document-old`,
  `documents-none`: ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440, no target under 44 px, headings
  in order; 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on the same four: the page never scrolls sideways;
  past the edge only the breadcrumb's last item. Found and fixed: the download button's words stood in two
  pieces on a phone (the kind and size are now read out only, the card's line above shows them); the two
  Document pages checked again at ten widths. Not checked: `documents-plan-2569`.

### 2.18 The ITA pages (2026-12-25; accepted with one change, H35)

Read as a visitor on 2026-12-25 (`collect11.cjs` → `content11.json`): four fiscal years (2567 to 2570) of
twenty-two MOITs each; fiscal year 2570 has no Evidence yet; MOIT pages read: 1, 2, 6 and 22 of 2569 and 1 of
2570. MOIT 2 of 2569 has eighteen Requirements and forty-two Evidence: thirty-eight files, two pages of this
site, two pages of other sites. The design is in `PAGES.md`. Against the live pages: the years are the
Homepage's service cards; a year's page offers the other years as chips (new); the MOIT page keeps the live
structure (contents, Requirements that open and close, Evidence as links, the MOIT before and after).

- **Checks (Chromium, self-review):** `round7.cjs` on `ita`, `ita-2569`, `ita-moit-2-2569`, `ita-moit-1-2570`:
  ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440, headings in order; 200% text at 375 and 1280 and
  WCAG 1.4.12 at 320 on the same four: the page never scrolls sideways and nothing passes the edge. Found and
  fixed: the breadcrumb's link "ITA" was 24 px wide to touch (every breadcrumb link now has 10 px of room at each
  side that moves nothing; `news-list` and `document-plan` checked again with it); the year page's rows stood
  40 px in from the panel's edge (an ordered list's own indent); the list's lead ran to four short lines. Not
  checked: the other three year pages, three more MOIT pages. The Requirement cards were not opened and closed
  by hand or by keyboard in this round.

### 2.19 The feedback page (2026-12-25; accepted, H36)

H34: "ร้องเรียน" is the site's own page `/contact/feedback`, redrawn in this look. Its words, fields, messages
and states come from the source (`src/pages/contact/feedback.astro`, `FeedbackForm.astro`,
`FeedbackSent.astro`, `src/lib/feedback.ts`); "ติดต่อทางอื่น" as read on 2026-12-25 (`collect12.cjs` →
`content12.json`; the live form was not sent). The prototype's form sends nothing: its button opens the sent
state, whose Reference number is a sample. The design is in `PAGES.md`. The Service catalog's sample
"ร้องเรียนผลิตภัณฑ์สุขภาพ" became the card "ร้องเรียน / เสนอแนะ", which goes to this page (its category,
"ร้องเรียนและเสนอแนะ", is a sample name).

- **H35's change on the MOIT page:** the links to the MOIT before and after are two short buttons.
- **Checks (Chromium, self-review):** 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on `feedback`,
  `feedback-refused`, `feedback-failed`, and on `feedback-sent` and `ita-moit-2-2569` before the last fix: the
  page never scrolls sideways; past the edge only the breadcrumb's last item. Found and fixed: at 200% text on
  a phone the form scrolled sideways (the send button's least width, 12rem, was wider than the form); two links
  inside sentences ("1567", "นโยบายความเป็นส่วนตัว") were 19 px tall to touch (44 px now, by padding that moves
  no line). After the fixes, `round7.cjs` on the four feedback states and `services`: ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440, no target under 44 px, headings in order. Not done: choosing a kind and moving through the form by keyboard by hand; the copy button has no script in the prototype.

### 2.20 The About pages (2026-12-25; accepted, H37)

Read as a visitor on 2026-12-25 (`collect13b.cjs` → `content13.json`): the About page's six destinations and
its Basic Page text; the organization page's text with a table of twenty holders of the office; three leaders;
eleven people in five units, each with a picture (saved at 360 px); the first page of the three document lists
(seven policies, eighteen plans, twenty results; only results has a next page; one policy has no fiscal year).
The design is in `PAGES.md`. Against the live pages: the six pages as chips under each heading (new); the
destinations are the Homepage's service cards; the head of the office stands in the hero's card.

- **Checks (Chromium, self-review):** `round7.cjs` on `about`, `about-organization`, `about-leadership`,
  `about-personnel`, `about-policies`, `about-results`: ten widths 320 to 1440, no overflow, axe 0 at 375 and
  1440, no target under 44 px, headings in order; 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on the first
  four: the page never scrolls sideways and nothing passes the edge. Found and fixed: the person cards' class
  name was the Homepage's own (`.pp`, round pictures), so the pictures came out oval (the cards are `.sf`
  now). Checked after the first report: `about-plans` in `round7.cjs` (0 faults) and 200% text and 1.4.12 on `about-policies` and `about-results` (pass). Not checked: 200% text on `about-plans`.

### 2.21 The Contact page (2026-12-25; accepted, H38)

Read as a visitor on 2026-12-25 (`collect14.cjs` → `content14.json`): the lead, four details (address with the
map link, telephone, email, opening hours) and the two routes; no official channel is set today. The design is
in `PAGES.md`.

- **Checks (Chromium, self-review):** `round7.cjs` on `contact` and `contact-channels`: ten widths 320 to 1440,
  no overflow, axe 0 at 375 and 1440, no target under 44 px, headings H1 H2 H2 H2; 200% text at 375 and 1280
  and WCAG 1.4.12 at 320: no sideways scroll, nothing past the edge. Found and fixed: the channel chips stood
  one a row (the card's own list rule), now a row.

### 2.22 Search, the 404 page and the Basic Pages (2026-12-25; accepted, H40)

Read as a visitor on 2026-12-25 (`collect15.cjs` → `content15.json`): the Search page's start state, the first
page of "สุขภาพ" (85 results; twenty a page; the eight groups with their counts), a query of one letter and one
that finds nothing; the two Basic Pages the footer links (`/pages/privacy`, `/pages/accessibility`). The 404
page's words are from `src/pages/404.astro`: no missing address was asked of the live site, since the site
writes each to its 404 log. The design is in `PAGES.md`.

- **Checks (Chromium, self-review):** `round7.cjs` on the four Search files, `not-found`, `page-privacy` and
  `page-accessibility`: ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440, no target under 44 px,
  headings in order; 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on `search-found`, `search-nothing`,
  `not-found`, `page-privacy`: no sideways scroll, nothing past the edge. Found and fixed: the search form was
  narrower in a state with no lead and no chips (the words' column now takes its full room). Not checked: 200%
  text on `search`, `search-short`, `page-accessibility`; `search` and `search-short` not captured again after
  the form fix.
- **After H39:** the 404 page's head redrawn (the number 404 in place of the label "ขออภัย"); `round7.cjs` 0
  faults, 200% text and 1.4.12 pass.
- Also changed: the organization page's hero ends in white, as the text under it (it ended in the page's tint).

### 2.23 The other status pages (2026-12-25; accepted, H41)

What the site answers today was read in the code (`src/pages`, `deploy/caddy/songhealth.caddy`), not asked of
the live site. The design, and which answers exist today, are in `PAGES.md`. Drafted: `error-400.html`,
`error-403.html`, `error-500.html`, `error-503.html` (the proxy's notice, standing alone) and
`search-failed.html`. The words of 400, 403 and 500 are the prototype's own; the failed search drops the live
message's "ขออภัย".

- **Checks (Chromium, self-review):** `round7.cjs` on `error-400`, `error-403`, `error-500`, `error-503`,
  `search-failed`: ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440 (`error-403` and `search-failed`
  at 1440 alone), no target under 44 px, one H1; 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on
  `error-400`, `error-500`, `error-503`, `search-failed`: no sideways scroll, nothing past the edge. Not
  checked: 200% text on `error-403` (the 400 page's shape).

### 2.24 The Health hub and the Health Reports list and page (2026-12-25; accepted, H42)

Read as a visitor on 2026-12-25 (`collect16.cjs` → `content16.json`): the hub's heading, lead and two
destinations; the Health Reports list's heading and lead. **The live list is empty** ("ยังไม่มีรายงานสุขภาพ"), so
the three reports shown are the repository's demo ones (`scripts/demo-dataset/content.ts`), with dates and file
sizes of the prototype's own, marked as samples. The Health Content pages' breadcrumb now goes to `health.html`.
The design is in `PAGES.md`. With these, every page under `src/pages` has a prototype.

- **Checks (Chromium, self-review):** `round7.cjs` on `health`, `health-reports`, `health-reports-none`,
  `health-report-dengue`: ten widths 320 to 1440, no overflow, axe 0 at 375 and 1440 (`health-reports-none` at
  1440 alone), no target under 44 px, headings in order; 200% text at 375 and 1280 and WCAG 1.4.12 at 320 on the
  four: no sideways scroll; only breadcrumb items pass the edge (the breadcrumb's own scroll, as on every
  page). Not checked: `health-report-performance` (the dengue page's shape, without a report date).

## Design facts the Homepage rests on

- Tokens, values copied from `src/styles/global.css`: brand-dark `#123c33`, brand-primary `#0b6b57`,
  deep-highlight `#0f8a70`, surface-soft `#eaf5f0`, bg-page `#f6f9f7`, surface-base `#fff`,
  border-default `#dce7e2`, text-primary `#16211d`, text-secondary `#65736d`,
  text-secondary-on-soft `#5d6a64`, accent-warm `#f3c95f`, plain-visual-to `#d6ece2`, topic-blue
  `#f0f5fc`, procurement-border `#c9dbf3`.
- Three tints the page uses that have **no token**: sky `#dbe7f7`, peach `#fbe7b3`, sage `#9ccdb9`.
- Layout: content width 1200 px; gutters 16 / 24 / 40 px; card gap 12 / 16 / 24 px; section spacing
  36 / 64 / 80 px (phone / tablet / desktop).
- No JavaScript. The switch is a hidden checkbox read with `body:has(#feat:checked)`.
- Motion: transforms only; a scroll-driven entry (`animation-timeline: view()` under `@supports`),
  one round on load in the hero, one on hover or focus; all off under `prefers-reduced-motion`.
