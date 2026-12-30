# Content Model — เว็บไซต์สำนักงานสาธารณสุขอำเภอสอง

> **Document ID:** 02-content-model
> **Status:** CLEAN REBASELINE v2.8 — CURRENT native-only publication
> **Version:** 2.8
> **Last Updated:** 30 ธันวาคม 2569 (2026-12-30): Feature 021 #707, a Service's icon name chooses its drawing
> **Depends On:** `00-website-foundation.md`, `01-information-architecture.md`
> **Purpose:** กำหนด semantic resources, fields และ relationships ที่ Songhealth ต้องการ โดยไม่สร้าง model ซ้ำกับ native CMS resources


> **V1 scope decision:** Product Owner comment `01a135e9-23e0-78c3-bcea-c752516828a8`
> (2026-10-13, Songhealth Feature 002 Plan Phase 0) defers unavailable Q3/Q4 enforcement from
> V1. Ordinary native content/Document/Media, publication, permissions and supported validation
> remain on EmDash 1.1.0. This revision awaits independent review and human acceptance; deferral
> is not implementation or PASS. No upstream change, new subsystem or production action is
> authorized. The same decision deferred structured ITA; Feature 004 brought ITA into V1 (below).

> **Prior native Q1 decision (save-time requiredness retained; publication hook superseded):** Product Owner comment `01a13788-95c6-72f5-8787-f86b4e0c5fd6` adopts EmDash 1.1.0
> save-time requiredness for genuinely mandatory native references. Missing such a reference need
> not be saveable as a draft. Other incomplete drafts follow native field validation. Optional/
> conditional relationships are not automatic publication gates where native enforcement lacks
> adequate data. D-REF remains deferred (spec #121 supersedes D-ITA); no custom reference adapter
> or internal-table access.

> **Current V1 simplification (Product Owner, 2026-10-14):** Songhealth uses native EmDash
> field/type/required-reference/cardinality checks at save and native RBAC/lifecycle at
> Publish/Schedule. No Songhealth-specific publication validation hook, editorial review,
> approval queue or confirmation step. Incomplete optional content may publish under
> native permissions; editorial completeness is the publisher's responsibility.
> D-REF remains deferred (spec #121 supersedes D-ITA); this decision is not runtime acceptance.

> **Feature 004 decision (Product Owner, 2026-11-02; spec #121, `docs/adr/0006`):** the V1
> content model gains MOIT (§18): one entry per MOIT per fiscal year, with its Requirements and
> Evidence in a blocks field. No historical-evidence guard is built. Spec #121 supersedes Feature
> 002's FR-014 to FR-017 and D-ITA; `specs/002-cms-content-model/` stays a record.

> **Feature 008 decision (Product Owner, 2026-11-11 and 2026-11-12; spec #239, #239 comment
> 6786631899, #248 comment 6826430670):** Service gains an optional Icon (§12), chosen from a
> fixed set of 18 by a Thai name for its picture. A Service without one shows the standard icon.
> It is Feature 008's only model change.

> **Feature 020 decision (Product Owner, 2026-12-22 to 2026-12-25; spec #680, #680 comment
> 8050119826, `docs/adr/0013`):** an Announcement of the type จัดซื้อจัดจ้าง is an e-GP
> Announcement (`GLOSSARY.md`): the site writes it from the office's e-GP Notices and keeps it in
> step with e-GP by itself, and staff post no procurement Announcement by hand (§6). The
> Announcement gains one field, Hidden, the one thing staff decide about an e-GP Announcement
> (§6). No collection is added: the notices the site has read are the importer's own data, not
> content. At the feature's switch-on, done when the redesigned Announcements pages are live, the
> 20 procurement Announcements staff posted, and their PDF Documents, leave the site (spec #680
> "The history, and the switch-on"). #681 builds the import of a winner notice, #682 the other
> kinds of notice, and #683 the Hidden field.

> **Feature 021 decision (Product Owner, 2026-12-25; spec #692 "New rules" 7, #692 comment
> 8063394880):** the icon name staff choose for a Service shows as a drawing, on its card and on its
> page. The field and its 18 names stay as they are (#695, #707).

---

# 1. Modeling Rules

1. Content type เกิดเมื่อข้อมูลมีความหมาย/lifecycle/fields ของตนเอง
2. Taxonomy ใช้สำหรับ classification ไม่ใช่ทุก noun
3. Relation ใช้เมื่อ reference/reuse มีคุณค่า
4. Presentation flag/section ไม่เป็น content type
5. Native CMS system fields ใช้สำหรับ internal ID, slug, publication state, timestamps, author/revision ตาม platform
6. Native Media Library ใช้สำหรับ raw image/file assets; ไม่สร้าง Media collection ซ้ำ
7. Contact ใช้ owner fields/site settings ก่อน; ไม่สร้าง Contact collection โดย default
8. Analytical metricsไม่อยู่ใน CMS Content Model

---

# 2. Native System Metadata

ทุก CMS-managed collectionสามารถใช้ native system metadata ตาม capability เช่น:

- stable internal content ID
- slug
- draft/published/scheduled state
- author/owner
- created/updated/published timestamps
- revisions/preview

Songhealth ไม่สร้าง fields ชุดเดียวกันซ้ำเป็น custom metadata เว้นแต่ความหมายต่างจริง เช่น Event Date หรือ Document Date.

---

# 3. Basic Page

ใช้เฉพาะ static/semi-static content ที่ไม่มี structured model อื่นเหมาะกว่า.

Fields:

- Title
- Summary optional
- Body
- optional images/files/related Documents ตาม use case

ไม่ใช้แทน News, Activity, Announcement, Health Content, Service, Personnel, Health Service, Health Report หรือ ITA.

---

# 4. News

ข่าวประชาสัมพันธ์/เรื่องราวที่มีช่วงเวลาการเผยแพร่.

Fields:

- Title
- Summary
- Body
- Featured Image
- News Category
- Topic / Health Topic
- Area optional
- Audience optional
- Source optional

Optional relations เกิดเฉพาะ use case เช่น related Document/Health Service.

`Featured` เป็น Homepage presentation relation/configuration ไม่ใช่ News subtype.

---

# 5. Activity

บันทึกกิจกรรม/ประชุม/ลงพื้นที่/เหตุการณ์.

Fields:

- Title
- Summary/Description
- Activity Date/Time
- Location text or known-place reference
- Topic/Area optional
- Featured Image / Gallery
- participants/context text

Internal Personnel relationเพิ่มเมื่อมีประโยชน์ต่อ structured reuse; external participantไม่ต้องสร้าง Personnel ทุกครั้ง.

---

# 6. Announcement

ประกาศทางการหรือข้อมูลที่ผู้ใช้ต้องรับทราบ/ดำเนินการ.

Fields:

- Title
- Summary/Details
- Announcement Type
- Topic/Audience optional
- Announcement Date
- Application/Open/Close datesเมื่อมี
- related Documents
- Hidden (Feature 020; acts on an e-GP Announcement only, below)

Expiry/Closed เป็น **domain metadata/presentation state** ไม่ใช่เหตุผลสร้าง CMS workflow state ใหม่.

**e-GP Announcement** (`GLOSSARY.md`; Feature 020, spec #680). An Announcement of the type
จัดซื้อจัดจ้าง comes from e-GP alone. The site's importer writes it from the e-GP Notices of one
stage of a procurement project, or of one procurement plan, and publishes it (`07` §3). It
shows one of them, the latest, and rewrites these fields at every later run, so they are that
notice's, not staff's:

- Title: the kind of notice, then the project's name without a trailing "โดยวิธีเฉพาะเจาะจง",
  such as "ประกาศผู้ชนะการเสนอราคา ซื้อเครื่องพิมพ์ตัวอย่าง"
- Details: the notice's text as paragraphs, in the notice's own words and numerals, with the
  rows of a table in it as a table, then a paragraph that links to the original on e-GP. A
  notice e-GP serves no text for has one line in their place, "ระบบ e-GP
  ไม่มีข้อความของประกาศฉบับนี้ให้แสดง", then the link (#682 comment 8056939010)
- Announcement Date: the day the notice went up on e-GP, else the feed's date
- Announcement Type: จัดซื้อจัดจ้าง
- Open/Close dates: none; each run clears one staff added (#681 comment 8052723849)

The kinds of e-GP Notice, by the type e-GP gives each, with the Announcement a kind belongs to
and the words that open its title:

| Announcement | Slug | Type | Title opens with |
| --- | --- | --- | --- |
| A procurement plan | `egp-plan-<plan number>` | P0 | แผนการจัดซื้อจัดจ้าง |
| A project's invitation | `egp-<project number>-invitation` | B0 | ร่างเอกสารประกวดราคา |
| | | 15 | ประกาศราคากลาง |
| | | D0 | ประกาศเชิญชวน |
| | | D2 | เปลี่ยนแปลงประกาศเชิญชวน |
| | | D1 | ยกเลิกประกาศเชิญชวน |
| A project's result | `egp-<project number>-result` | W0 | ประกาศผู้ชนะการเสนอราคา |
| | | W2 | เปลี่ยนแปลงประกาศผู้ชนะการเสนอราคา |
| | | W1 | ยกเลิกประกาศผู้ชนะการเสนอราคา |

The latest notice of a stage is the one with the highest sequence number, then of the later
day, which is the day it went up on e-GP, else the feed's date, then of the kind lower in the
table (#682 comment 8056939010). So a winner notice that is cancelled shows as
"ยกเลิกประกาศผู้ชนะการเสนอราคา …" at the same address, and shows as a winner notice again when it
is issued again.

A procurement plan is one notice and one Announcement, whatever number of items e-GP lists it
as. Its title names the item with the lowest code, and how many more the notice lists, such as
"แผนการจัดซื้อจัดจ้าง จัดซื้อเครื่องพิมพ์ตัวอย่าง และอีก 2 รายการ"; its items are the rows of the table
in its details. A plan's number may open with a letter, which its slug has in lowercase, such
as `egp-plan-m99080000001`.

The importer keeps every notice it has read. Once it holds a notice's text, the same notice
read again without text changes nothing.

The importer gives it no related Documents. One staff attached stays, since a plugin cannot
write an entry's related Documents in EmDash 1.1.0 (`docs/agents/emdash-1.1.0.md` "Plugins and
plugin settings").

It is made at the slug `egp-<project number>-result` for the result of a procurement project,
`egp-<project number>-invitation` for its invitation and `egp-plan-<plan number>` for a
procurement plan, which does not change when the title does. If staff change the slug, the
importer still rewrites that entry, at the address they gave it (#681 comment 8052723849). An
Announcement someone else made at one of these slugs is taken for the notice's at the next run,
and rewritten (#681 comment 8053431900).

Hidden ("ซ่อนประกาศนี้จากหน้าเว็บ") is a field of every Announcement, a tick that shows as a switch
in the edit form and nowhere on a public page. Whoever may edit the entry decides it, an Editor
or an Administrator (`06`). It acts on e-GP Announcements only (#680 comment 8050381591): on any
other Announcement it changes nothing. The Admin's switch has no help text of its own
(`docs/agents/emdash-1.1.0.md` "Admin input"), so the field's label carries it in brackets after
the name (#683 comment 8061591774, answer 1): "มีผลเฉพาะประกาศจาก e-GP: เปิดแล้วประกาศออกจากหน้าเว็บทันที
จนกว่าจะปิด ส่วนช่องอื่นของประกาศจาก e-GP เว็บเขียนทับจาก e-GP เองทุกครั้งที่ดึงข้อมูล".

- **On.** The entry leaves the site at once: its address answers as a missing page, and the
  Announcements list, the Homepage and `/search` no longer show it. The edit form saves by itself
  two seconds after a change, so the switch needs no press of Save or Publish. The entry stays
  off through every later run, which goes on rewriting it, unpublished, from its latest notice.
  One that someone publishes or schedules while it is Hidden is taken off again as soon as it is
  published (answer 2). One moved to the Trash is restored by the next run that reads its notice
  (#681 comment 8052723849), still unpublished.
- **Off.** An entry that was Hidden and is off the site is published again at once, with its
  latest notice's content, whether the tick took it off or staff had unpublished it before they
  turned the tick on (#683 comment 8064374479, decision 2); where the importer holds no notice
  for it any more, as it stands. An e-GP Announcement staff unpublished and never made Hidden is
  not published by a save: it is back at the next run that reads its notice, as any is.
- **The importer never writes the tick, with one exception** (answer 3): when a Hidden entry was
  deleted for good, the entry the next run makes at its address is made Hidden, so the staff
  member's decision lasts. The importer keeps, beside the id of the entry it wrote for an
  address, whether that entry is Hidden.

---

# 7. Health Content

ความรู้สุขภาพ evergreen.

Fields:

- Title
- Summary
- Body
- Health Topic
- Audience optional
- Source/Byline
- Featured Image/Media
- Last Reviewed Date optional
- Next Review Date optional

Review date ไม่ auto-unpublish content; ใช้ช่วย editorial maintenance.

---

# 8. Personnel

Public personnel directory; ไม่ใช่ HR system.

Logical data:

- Prefix
- First/Last Name
- Display Name
- Profile Image
- public position/assignment information
- Organizational Unit
- current public assignment/unit/visibility only (accepted Q2); assignment history is outside V1
- public contactเฉพาะที่เหมาะสม
- public visibility/current status

ผู้บริหารเป็น role/assignment view ไม่ใช่ Personnel type ใหม่.

CMS login account ≠ Personnel record.

เก็บเฉพาะข้อมูลที่เหมาะต่อการเผยแพร่; ไม่เก็บ Citizen ID, private address, DOB, HR-sensitive data.

V1 updates the same Personnel identity. No assignment-history dates, retained past assignments or public past-assignment directory; later history needs require a separately confirmed use case.

---

# 9. Organization

ใช้เมื่อองค์กร/หน่วยงานมีข้อมูลและถูกอ้างซ้ำอย่างมีความหมาย.

Logical fields:

- Name
- Organization/Unit Type
- Description/Responsibilities optional
- parent/affiliationเมื่อจำเป็น
- public contact fieldsเมื่อ owner นี้ต้องมี
- active/inactive visibilityเมื่อมี use case

Internal Unit และ External Organizationอาจใช้ model เดียวพร้อม type หาก fieldsใกล้กัน; อย่าแยก collectionเพียงเพราะชื่อ conceptual ต่างกัน.

---

# 10. Area Reference

Area เป็น shared hierarchical reference สำหรับ classification/service area เช่น:

```text
Province → District → Subdistrict → Village
```

ต้องรักษา official/stable codeเมื่อใช้เชื่อมข้อมูลอื่น.

Exact implementationเป็น hierarchical taxonomy หรือ reference collectionตาม metadata/query needs; Content Model ไม่บังคับสร้าง Area table/collection.

---

# 11. Health Service

สถานบริการสุขภาพจริง; ไม่ใช่ HIS.

Fields:

- Official Name
- Display Name optional
- official facility/service code
- Health Service Type
- operational status
- affiliation/Organization optional
- address + map coordinates
- opening hours
- public contact fields
- service area reference(s)
- services offered relation
- image optional

Location ≠ Service Area.

ไม่รวม patient data, EMR, appointment, queue, billing หรือ stock.

---

# 12. Service

ข้อมูลบริการ/guidance ที่ประชาชนเข้าถึงหรือขอรับได้.

Fields:

- Name
- Summary
- Icon (optional): หนึ่งในชุดไอคอนที่กำหนดไว้ สำหรับการ์ดและหน้าของบริการ ซึ่งแสดงเป็นภาพวาด; ไม่เลือก = ภาพวาดมาตรฐาน (`docs/design/DESIGN.md` §5.1)
- Category/Topic/Audience
- Ownership Type
- Provider/Owner
- Channel(s)
- Eligibility guidance
- Steps
- Required Documents guidance
- Duration/Fees/Notesเมื่อมี
- contact/location guidance
- External URLเมื่อเป็น external service
- related Document(s)
- Health Service relation(s)เมื่อบริการมีหลายสถานที่

Service stepsเป็นข้อมูลอธิบาย ไม่ใช่ workflow/case tracking.

ไม่รวม universal transaction, payment, signature, SLA, appointment หรือ queue engine.

---

# 13. Document

Document คือ **semantic public record around a file**, ไม่ใช่ raw file asset.

Fields:

- Title
- Summary optional
- Document Type
- Topic optional
- Document Date optional
- Fiscal Year optional
- Owner/Source optional
- file field → native Media Library asset
- successor/current-version relation optional
- status/context metadataเมื่อ domainต้องการ เช่น superseded/expired

Document reuse ได้ใน About, Service, Health Report และ Announcement. ITA Evidence ไม่ใช่ Document: file block ของ MOIT เลือกไฟล์จาก Media Library โดยตรง และไฟล์ที่ใช้ทุกปี เช่น กฎหมายหรือประมวลจริยธรรม ใช้ไฟล์เดิมจาก library ซ้ำได้ (§18).

Do not duplicate the same authoritative file merely because it appears in multiple contexts. Native reuse shares the current source; it does not freeze historical bytes or metadata. Native replacement/deletion may affect those consumers; immutable targets and published-reference removal vetoes are deferred (§20).

Document ไม่ใช่ DMS/สารบรรณ/digital-signature workflow.

---

# 14. Native Media Resource

Version 1 **ไม่สร้าง Songhealth Media collection**.

ใช้ CMS Media Library สำหรับ:

- image/file upload
- reusable selection
- alt text
- caption
- dimensions/type/size metadata
- usage tracking
- gallery/image/file fields

Per-use alt/captionสามารถอยู่กับ field/gallery positionตาม native capability.

Credit/rights/source เพิ่มเป็น targeted metadata/plugin เฉพาะเมื่อมี real requirement; ไม่สร้าง full DAM modelล่วงหน้า.

Large videoใช้ external video platformเป็น default.

---

# 15. Contact Data

Version 1 **ไม่สร้าง generic Contact Information collection โดย default**.

Default:

- office contact → site/office settings
- Health Service contact → fields on Health Service
- Service contact/guidance → fields/relation on Service
- Personnel public contact → Personnel fieldsเฉพาะที่เหมาะสม
- Organization contact → Organization fieldsเมื่อจำเป็น

สร้าง shared Contact entityภายหลังเมื่อพบ object เดียวถูก maintain/reuseข้ามหลาย ownersจริง.

---

# 16. Health Report

Health Report = metadata + Document.

Fields:

- Title
- Summary
- Report Type
- Health Topic
- Reporting Period
- Fiscal Year optional
- Area optional
- Owner/Source
- Published/report dateเมื่อมีความหมาย
- Report Document relation

ไม่แตก metrics/tablesจาก PDF เข้า CMS โดย default.

---

# 17. Dashboard Boundary

Dashboard/analytical metrics **ไม่เป็น CMS content model**.

Content Model กำหนดเพียง:

- Health Report ≠ analytical dataset
- CMSไม่เป็น owner ของ KPI/time-series/clinical metrics
- shared Area/Facility identifiersควรใช้ official/stable codesเมื่อเชื่อมกัน

Database/API/process topologyของ Dashboardอยู่นอก Content Model.

---

# 18. ITA

หลักฐานการประเมิน MOPH ITA ของแต่ละปีงบประมาณ ตาม spec #121 และ `docs/adr/0006`. คำศัพท์ตาม `GLOSSARY.md`: ITA, MOIT, Requirement, Evidence, Round.

MOIT คือ **one entry per MOIT per fiscal year** ใน collection เดียว (Admin group "ITA") ที่รองรับ drafts, revisions, preview, scheduling และ SEO แบบ Document; URL pattern `/ita/{slug}`.

Fields (ชื่อใน Admin อยู่ในวงเล็บ):

- Title ("ชื่อตัวชี้วัด"): ชื่อตัวชี้วัดตามถ้อยคำของคู่มือปีนั้น โดยไม่มีคำนำหน้า "MOIT n"
- Fiscal Year ("ปีงบประมาณ"): ปีงบประมาณ พ.ศ. เป็นจำนวนเต็ม
- Number ("ลำดับ MOIT"): เลข MOIT เป็นจำนวนเต็ม
- Summary optional ("สรุป"): หนึ่งถึงสองประโยคใต้ชื่อ
- Last Updated optional ("ปรับปรุงล่าสุด"): วันที่ที่เจ้าหน้าที่ตั้งเมื่อเผยแพร่แต่ละ Round เพราะ native timestamps ไม่บอกว่า live version เปลี่ยนเมื่อไร
- Requirements and Evidence ("ข้อกำหนดและหลักฐาน", field `evidence`): blocks field ไม่เกิน 100 blocks จาก block types ด้านล่าง

Title, Fiscal Year และ Number จำเป็น.

Block types (หมวด "ITA" ใน block picker):

| Block | Fields |
| --- | --- |
| ข้อกำหนด (Requirement) | "ข้อ" เช่น "1" หรือ "1.1"; "ชื่อข้อกำหนด" |
| หลักฐาน: ไฟล์ (Evidence) | "ชื่อหลักฐาน"; "ไฟล์" จาก Media Library; "รอบการประเมิน"; "หมายเหตุ" optional เช่น เดือนที่ไฟล์ครอบคลุม |
| หลักฐาน: ลิงก์ (Evidence) | "ชื่อหลักฐาน"; "ที่อยู่เว็บ"; "รอบการประเมิน"; "ข้อมูลปัจจุบัน (เปลี่ยนตามเวลา)" สำหรับลิงก์ไปหน้าที่แสดงข้อมูลของวันนี้ |

ทุก field ของ block จำเป็น ยกเว้น "หมายเหตุ" และ "ข้อมูลปัจจุบัน (เปลี่ยนตามเวลา)". Round ("รอบการประเมิน") เป็น select ที่ต้องมีค่า: "ไม่ระบุรอบ" (ค่าเริ่มต้น), "รอบ 6 เดือน" หรือ "รอบ 12 เดือน"; มี "ไม่ระบุรอบ" เพราะ Admin ล้างค่า select ที่เลือกแล้วไม่ได้.

Grouping rule (หน้าเว็บและ search ใช้กฎเดียวกัน):

- Requirement block เปิดกลุ่ม และ Evidence blocks ที่ตามมาอยู่ในกลุ่มนั้น
- Requirement ที่เลขมีจุด เช่น "1.1" เป็น sub-Requirement ของ Requirement ล่าสุดที่เลขไม่มีจุด; sub-Requirement ที่ไม่มี Requirement แบบนั้นอยู่ก่อนเป็นกลุ่มของตนเอง
- จุดท้ายเลขเป็นเครื่องหมายวรรคตอน: "1." คือ "1"
- Evidence ก่อน Requirement แรกแสดงก่อน โดยไม่อยู่ในกลุ่มใด
- block ของ type อื่นไม่แสดง

Slug: `moit-{number}-{fiscal_year}` เช่น `moit-2-2570` ที่เจ้าหน้าที่ตั้ง เพราะ slug ไม่ซ้ำภายใน collection และ URL pattern resolve entry ด้วย slug อย่างเดียว. หน้าเว็บอ่านเลขและปีจาก fields ดังนั้น slug ที่ไม่ตาม convention ยังใช้ได้ เว้นแต่ slug ชนกับหน้าปี (`03` §11).

ชื่อหลักฐานบอกบริบทของตนเอง คือเลขข้อและสิ่งที่ไฟล์เป็น เช่น "1.2 ฟอร์มเผยแพร่ …": หัว block ใน Admin แสดงชื่อนี้ และ search หา MOIT ที่มีหลักฐานนั้นได้ด้วยชื่อนี้ (`08` §5).

ไม่มี taxonomy, relation, year record หรือ entry ต่อ Evidence.

The ITA attributes Feature 002 recorded, re-mapped:

| Feature 002 resource | V1 |
| --- | --- |
| Fiscal Year | Fiscal Year field ของ MOIT; รายการปีสร้างจาก MOIT ที่เผยแพร่ ไม่มี record หรือ display order ของตนเอง |
| Section / MOIT | MOIT entry: Number, Title, Summary; เรียงตาม Number |
| Requirement / Item | ข้อกำหนด block: เลขข้อและชื่อ; เรียงตามลำดับ block |
| Evidence item | หลักฐาน: ไฟล์ block (ไฟล์จาก Media Library) หรือ หลักฐาน: ลิงก์ block (URL): ชื่อหลักฐานและ Round; เรียงตามลำดับ block; ไม่มี route ของตนเอง |

Guarantees (`docs/adr/0006`): ไม่มี historical-evidence guard. EmDash 1.1.0 replace เขียนทับไฟล์เดิม ลบ media ได้แม้ถูกใช้อยู่ และ revisions ถูก prune ดังนั้น V1 ใช้ข้อควรระวังของเจ้าหน้าที่ (`05` §7), แท็บ "Used in" ของ Media Library, revisions, Admin change log (`docs/adr/0005`) และ backups แทน. ไฟล์ที่หายแสดงสถานะไม่พร้อมให้บริการแบบเดียวกับไฟล์ของ Document. ไม่มี write-once media, usage lock, snapshot, retained revisions, scoring หรือ compliance engine.

---

# 19. Core Relationships

```text
Personnel ── Organization

Health Service ── Organization
Health Service ── Service
Health Service ── Area Reference

Service ── Document
Service ── Health Service

Health Report ── Document

```

News/Activity/etc. add relations only where real discovery/reuse needs them. ITA has no relations: a MOIT holds its Requirements and Evidence as blocks (§18).

---

# 20. Lifecycle Rule

CMS publishing stateและ domain stateเป็นคนละเรื่อง.

Examples:

- CMS draft/published/scheduled = publication lifecycle
- Announcement closed/expired = business timing
- Health Service temporarily closed/inactive = operational status
- Document superseded/expired = document context

อย่าสร้าง universal lifecycle enumให้ทุก collection.

### V1 validation and native limitation boundary

V1 uses only EmDash native schema required/type/format/unique/reference/cardinality checks
at create/save and native RBAC, lifecycle, revision, scheduling and built-in validation
at Publish/Schedule. Native `title` for semantic records, a Document's `file`, and
Health Report → Document are required on create/save; other missing fields and
classifications are optional unless an explicitly accepted native save rule applies.
Incomplete drafts that violate a native required rule are refused; staff are responsible
for editorial completeness before publishing.

No Songhealth-specific `content:beforePublish` / `content:beforeSchedule`
validation hook or extra data/taxonomy completeness rule is proposed. No editorial
review, approval, confirmation, reference adapter or promoted-reference mirror.
Missing optional data is not a Songhealth publish/schedule refusal. Native errors and
permissions remain binding.

Native references and media are not immutable. A selection does not guarantee
availability under concurrent/later target changes. D-REF cross-record availability/
removal veto remains deferred, and ITA has no historical-evidence guarantee (§18). Public reads
exclude draft targets and safely omit unavailable links/files. Staff may manually
inspect reuse; this is not an automated dependency lock.

---

# 21. Classification Rule

Prefer taxonomyเมื่อ:

- valueเป็น classification
- many content entries share it
- field metadataน้อย

Prefer collection/referenceเมื่อ:

- objectมี fields/identity/relationsของตัวเอง
- ต้อง browse/manageเป็น entity

อย่าสร้าง collectionสำหรับ Topic/Audience/Type หาก taxonomyเพียงพอ.

---

# 22. Explicit Non-Goals

Version 1 ไม่สร้าง:

- Health Metric CMS collection
- Media collection duplicate of CMS Media Library
- generic Contact collection without reuse need
- generic File collection separate from Document + native media
- approval/workflow entities
- audit entities
- search projection entities
- dashboard metrics inside CMS
- snapshot engine for historical master data
- universal status model

---

# 23. Implementation Mapping Gate

ก่อนสร้าง collection/relationใหม่ ต้องตอบ:

1. เป็น Product entity จริงหรือเพียง presentation/classification?
2. Native field/taxonomy/media/settings primitiveทำได้หรือไม่?
3. มี reuse/relationship requirementจริงหรือไม่?
4. ถ้าทำเป็น collection จะลด duplication มากกว่าค่า maintenanceหรือไม่?

Exact collection/field/relation definitionsจะถูกสร้างใน fresh Spec Kit หลัง baseline นี้ได้รับ Human Acceptance.

---

# 24. Content Model Decision

Canonical Songhealth semantic collectionsสำหรับ Version 1 มีแนวโน้มเพียง:

- Basic Page
- News
- Activity
- Announcement
- Health Content
- Personnel
- Organization (เมื่อมี structured reuse)
- Health Service
- Service
- Document
- Health Report
- MOIT (ITA, §18)

Area and current-assignment representationเลือก primitive ที่เล็กที่สุดตอน implementation planning. ITA Evidence อยู่ใน blocks ของ MOIT และไฟล์อยู่ใน native Media Library (§18).

> **Model meaning; reuse platform primitives; do not model infrastructure twice.**
