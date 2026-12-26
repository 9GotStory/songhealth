# Native Publishing Lifecycle — เว็บไซต์สำนักงานสาธารณสุขอำเภอสอง

> **Document ID:** 07-publishing-workflow
> **Status:** CLEAN REBASELINE v2.6 — CURRENT native-only publication
> **Version:** 2.6
> **Last Updated:** 26 ธันวาคม 2569 (2026-12-26): Feature 020, e-GP Announcements
> **Depends On:** `00-website-foundation.md`, `01-information-architecture.md`, `02-content-model.md`, `03-sitemap.md`, `04-homepage.md`, `05-admin-cms.md`, `06-roles-permissions.md`
> **Purpose:** กำหนด publishing semantics ที่ Songhealth ต้องการโดยใช้ lifecycle ของ CMS เป็น baseline และไม่สร้าง workflow engine ซ้ำ


> **V1 scope decision:** Product Owner comment `01a135e9-23e0-78c3-bcea-c752516828a8`
> (2026-10-13, Songhealth Feature 002 Plan Phase 0) defers unavailable Q3/Q4 enforcement from
> V1. Ordinary native content/Document/Media, publication, permissions and supported validation
> remain on EmDash 1.1.0. The reduced V1 scope is reflected in the reviewed Feature 002 Plan;
> deferral is not implementation or PASS. No upstream change, new subsystem or production action
> is authorized. The same decision deferred structured ITA; Feature 004 brought ITA into V1
> (below).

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

> **Feature 004 decision (Product Owner, 2026-11-02; spec #121, `docs/adr/0006`):** MOITs publish
> through the same native lifecycle as other content (§6, §12). ITA has no historical-evidence
> guard; the staff precautions are in `05` §7.

> **Feature 020 decision (Product Owner, 2026-12-22 to 2026-12-25; spec #680, #680 comment
> 8050119826, `docs/adr/0013`):** the site publishes e-GP Announcements (`GLOSSARY.md`) itself
> and rewrites them at every run of its importer: no person presses Publish on one, a staff
> edit of one does not last, and the one thing staff decide is whether it is Hidden (§3). The
> importer reads e-GP once a week by itself, the one recurring schedule (§5). Everything else
> publishes as before. Before the feature's switch-on the code may reach Production in a
> Release: paused, it asks e-GP nothing. It still publishes from notices it holds already: the
> ones an Administrator hands its import path, as the history is before the switch-on, and an
> e-GP Announcement whose Hidden switch staff turn off (spec #680 "The history, and the
> switch-on"; #685 comment 8079100629, answer 1). #681 builds the publication at an import, #683
> Hidden and #685 the weekly run and the pause.

---

# 1. Principle

> **Native publishing lifecycle first. Domain metadata stays domain-specific.**

Version 1 ไม่สร้าง universal Songhealth state machine.

---

# 2. Core Editorial Lifecycle

Baseline editorial lifecycle ต้องรองรับ:

```text
Draft
  ↓
Publish now / Schedule
  ↓
Published
```

และ:

- Published content อาจมี pending draft changes โดย public version เดิมยังคง live จน publish changes
- Unpublish ทำให้ content ไม่อยู่ใน public query แต่ยังแก้ไขต่อได้
- Trash เป็น soft-delete boundary
- permanent deletion เป็น privileged destructive action

ใช้ lifecycle ที่ CMS มีอยู่ ไม่สร้าง `Pending Review`, `Approved`, `Publishing`, `Failed`, `Archived` หรือ state กลางของ Songhealth เว้นแต่ domain นั้นมีความหมายทางธุรกิจจริงและ native metadata ไม่พอ.

---

# 3. Direct Native Publishing — No Article Approval

Version 1 ไม่มี Approval Workflow engine, reviewer/approver หรือการส่งบทความเพื่อรอตรวจ/ยืนยัน. ผู้มีสิทธิ์ Publish/Schedule ตาม Native RBAC ใช้ปุ่มมาตรฐานของ EmDash ได้โดยตรง ไม่มี Songhealth-specific confirmation step.

```text
Authorized publisher → Native Publish / Schedule
Draft-only author    → Native Save Draft
```

ผู้มีสิทธิ์ Publish สามารถเผยแพร่ Draft ที่เข้าถึงได้ตาม Native RBAC โดยไม่ต้องรอการตรวจสอบจากผู้ใช้คนอื่น. สิทธิ์การเขียน Draft และสิทธิ์เผยแพร่ยังเป็นคนละ permission ตาม native CMS.

ไม่ต้องมี:

- Submit for Review
- Pending Review
- Approved
- Reviewer assignment
- Approval queue
- self-approval rules
- multi-stage workflow

เปิด requirement เหล่านี้ใหม่ได้เมื่อมี workflow จริงของหน่วยงานหรือข้อกำกับที่ต้องพิสูจน์การอนุมัติอย่างเป็นทางการ.

**One exception: e-GP Announcements** (Feature 020; `docs/adr/0013`; `02` §6). The site's
importer publishes an e-GP Announcement when it creates it and each time it rewrites it, and
no person presses Publish. Each run rewrites the title, details, date and type from the
notice and clears the open and close dates (`02` §6), so a staff edit of those is gone after
the next run that reads the notice, and an e-GP
Announcement that staff unpublished, moved to the Trash or deleted is back then too. Staff
take one off the site by turning on Hidden in its edit form, which lasts until they turn it off
(#683; `02` §6): the importer unpublishes the entry at once, keeps it unpublished through every
run, takes it off again as soon as it is published, by a person or on a schedule, and publishes
it again, with its latest notice's content, when Hidden is turned off. This is no
approval or review step, and it adds no lifecycle state: the importer writes through the
native content operations a plugin is given (`10` §22).

---

# 4. Published Changes

การแก้ content ที่เผยแพร่แล้วต้องไม่ทำให้ draft edit ออกสู่ public โดยอัตโนมัติเมื่อ platform รองรับ live + draft revisions.

Staff ควรสามารถ:

- Save draft changes
- Preview pending changes
- Compare/review revision เมื่อจำเป็น
- Publish changes
- Discard pending draft เมื่อจำเป็น

ไม่สร้าง proposed-revision subsystem ของ Songhealth หาก platform มี behavior นี้อยู่แล้ว.

---

# 5. Scheduling

Version 1 รองรับ one-time future publishing ผ่าน native scheduler.

ต้อง:

- แสดง timezone ชัดเจน
- ไม่เผยแพร่ก่อนเวลาที่กำหนด
- เก็บ current live revision ไว้จน scheduled update สำเร็จ
- แสดง overdue/failure ให้ผู้ดูแลตรวจได้ตาม platform capability

ไม่สร้าง:

- recurring schedules
- cron-expression UI
- queue console
- custom retry manager
- scheduled-unpublish engine

**One exception to "no recurring schedules"** (Feature 020; `docs/adr/0013`): the e-GP
importer reads e-GP by itself once a week, on Sunday at 19:00 Asia/Bangkok, over the 180 days
that end on the day it starts (#685; #685 comment 8079100629). The site runs this schedule
itself: nobody sets it, and the importer asks EmDash's scheduler for it the first time the
Admin page "ประกาศจาก e-GP" is opened (`05` §3.3). It is the importer's own schedule, not a
schedule staff set on content, and it brings no schedule editor, queue console or retry
manager. The Administrator's pause switch stops it: while the importer is paused no weekly run
starts, and on a new installation it is paused until an Administrator first turns the switch
off (`05` §3.3; `docs/operations/production-foundation.md` §7.14).

หาก content type มีวันหมดอายุ ให้ model เป็น domain metadata ก่อน และเลือกกลไกที่เล็กที่สุดใน implementation.

---

# 6. Domain-specific Lifecycle Metadata

บางข้อมูลมี business state ที่ไม่ใช่ publishing state เช่น:

- Announcement: วันที่เริ่ม/สิ้นสุดความเกี่ยวข้อง
- Health Service: operational status เช่น active / temporarily closed / inactive
- Document: current / superseded / expired ตามความหมายของเอกสาร
- Personnel: current public assignment/visibility; assignment history is outside V1 (Q2)
- ITA: MOIT เป็นของปีงบประมาณใน field ของตนเอง; MOIT ของปีที่ผ่านไปยังเผยแพร่อยู่ และปีใหม่เป็น entry ใหม่ (`05` §7)

กฎเหล่านี้อยู่ใน Content Model/domain feature ที่เกี่ยวข้อง ไม่สร้าง universal workflow engine.

หาก record ต้องไม่ public อีกต่อไป ให้ prefer native unpublish/visibility mechanism เมื่อความหมายตรง. หากต้องคง historical public page ให้เก็บ Published และแสดง domain status อย่างชัดเจน.

---

# 7. Native Validation Only

ใช้ EmDash native schema `required`, type/format, unique, reference/cardinality
constraints at create/save and native built-in checks at Publish/Schedule.
Native semantic title, Document file and mandatory Health Report → Document
are save-time requirements. Other fields and classifications remain optional
where native schema permits. Editorial completeness is the publisher's responsibility.

**No Songhealth-specific `content:beforePublish` or `content:beforeSchedule`
hooks, custom completeness predicates, article review/approval or confirmation UI.**
Native RBAC-authorized staff publish or schedule directly. Native errors, revisions,
concurrency, secure preview and scheduler semantics remain. Missing optional
information does not cause a Songhealth-specific publication refusal.

D-REF cross-record target availability/removal guarantees remain deferred, and ITA builds
no historical-preservation guarantee (`docs/adr/0006`); save-time requiredness does not
establish them.

---

# 8. Preview

ใช้ secure native preview ของ CMS.

Public route ต้องไม่เปิด Draft ผ่าน query parameter ที่ไม่มีการยืนยันสิทธิ์.

ไม่สร้าง preview token system ของ Songhealth หาก platform มี signed/time-limited preview อยู่แล้ว.

---

# 9. Revisions, Autosave, Locking and Concurrency

ใช้ native capability เมื่อเปิดให้ collection:

- autosave
- revision history
- live/draft comparison
- restore revision
- edit lock
- optimistic concurrency/version token

These are native entry-level protections, not cross-record atomicity. Pending-draft guarantees
cover data the platform actually stages in the content revision; shared media bytes, linked records
and separately maintained taxonomy/SEO/byline metadata are not assumed to be frozen together.
The reviewed Feature 002 Plan documents these native boundaries; focused implementation verification remains future work.
No blanket pending-change or cross-resource PASS is inferred.

Songhealth ไม่สร้าง revision tables, locking service หรือ conflict protocol แยก.

Automation/agent writes ต้องใช้ concurrency precondition ที่ platform รองรับเมื่อมี เพื่อไม่ overwrite งานใหม่กว่า.

---

# 10. Delete and Restore

ใช้ Trash/Restore เป็นค่าเริ่มต้นแทน hard delete.

Permanent content delete จำกัดเฉพาะ privileged administrator through native permissions and the native
already-trashed precondition. Staff should consider usage/retention and repair references before
destructive maintenance. This is an operational precaution, not a server-enforced dependency veto:
the pinned native purge path does not invoke the trash before-delete hook or refuse published
backlinks. Media deletion/replacement likewise lacks historical/required-reference policy vetoes.
The unavailable Q3/Q4 guarantees are deferred, not passed through permissions or staff review.

ไม่สร้าง custom Archive Center หาก native Trash + domain status เพียงพอ.

---

# 11. Traceability

Version 1 ใช้:

- author/owner
- created/updated/published timestamps
- revision history
- native operational logs

เป็น baseline evidence for ordinary native editing. Native revisions are finite/prunable and
do not retain overwritten media bytes; V1 promises no immutable historical-evidence/audit archive.

ไม่สร้าง Central Audit Log ของ Songhealth เว้นแต่ requirement ด้านกฎหมาย/กำกับดูแลระบุเหตุการณ์และ retention ที่ native evidence ไม่ครอบคลุม.

---

# 12. Homepage and ITA

Homepage curation reuses ordinary native content publication. A MOIT publishes through the same
native draft, preview, schedule, publish and revision lifecycle (`02` §18), and staff set its
"ปรับปรุงล่าสุด" date when they publish a Round. No Homepage/ITA workflow engine or snapshot
subsystem is created. A missing linked target is omitted or represented as safely unavailable in
public reads, without exposing editorial content; native lifecycle permission alone does not
guarantee linked-record availability or immutability.

---

# 13. Failure Semantics

หาก Save/Publish/Schedule ล้มเหลว UI ต้องไม่แสดงว่าการเปลี่ยนแปลงสำเร็จ.

หลัง network uncertainty ให้ re-read current state ก่อน retry action ที่มีผลต่อ lifecycle.

ใช้ native scheduler/publish failure behavior ก่อน; custom retry/state model เพิ่มเฉพาะเมื่อ operational evidence พิสูจน์ว่าจำเป็น.

---

# 14. Explicit Non-Goals

Version 1 ไม่มี:

- custom workflow engine
- formal approval state machine
- reviewer assignment
- multi-stage approval
- custom scheduler
- custom revision system
- custom lock service
- queue/retry dashboard
- universal archive/restore state machine
- AI publishing gates

---

# 15. Acceptance

Publishing baseline ผ่านเมื่อ:

- Draft ไม่ public
- Published edits เก็บ draft แยกจาก live version
- Preview ปลอดภัย
- publish/schedule ใช้ permission ของ platform
- scheduled publishing ทำงานตาม timezone
- stale/concurrent writes ไม่ overwrite แบบเงียบ
- Trash/restore ทำงานได้
- domain status ไม่ถูกปนกับ CMS publishing state
- ไม่มี custom approval/revision/scheduler infrastructure ที่ซ้ำ platform

> **Use the platform lifecycle; customize only real domain meaning.**
