# Songhealth

The public website and CMS of สำนักงานสาธารณสุขอำเภอสอง (the Song District Public Health Office): what
citizens find, and what staff publish. Detailed meaning lives in
`docs/website-modernization-docs/current/00`–`09`; this file fixes the words.

## Content kinds

**News** (ข่าว):
A dated public-relations story from the office or its network that tells people something or asks them to act, such as an invitation or a PM 2.5 warning.
_Avoid_: Post, article

**Health News** (ข่าวสุขภาพ):
News about a Health Topic. A view of News, not a separate kind.
_Avoid_: Health article

**Activity** (กิจกรรม):
A record of a meeting, field visit or event the office or its network took part in, told after it happened. The invitation before the same event is News.
_Avoid_: Event post, gallery

**Announcement** (ประกาศ):
Official information people must notice or act on, possibly with its own open and close dates.
_Avoid_: Notice post

**Current Announcement** (ประกาศที่ยังไม่ปิด):
An Announcement whose close day has not passed, or that has no close date; one not open yet is current too.
_Avoid_: Open announcement, active announcement

**e-GP Notice** (ประกาศใน e-GP):
One notice the office published in the government procurement system (e-GP), of one of nine kinds: a procurement plan; for a project's invitation, the draft bidding documents, the reference price, the invitation, a change to it or its cancellation; for a project's result, the winner notice, a change to it or its cancellation. A procurement plan is one notice, which e-GP's feed lists once for each of the plan's items.
_Avoid_: e-GP Announcement (for this meaning), feed item

**e-GP Announcement** (ประกาศจาก e-GP):
A procurement Announcement the site creates and keeps in step with e-GP by itself: it shows one procurement plan, or the current state of one stage of a procurement project, its invitation or its result, from that stage's latest e-GP Notice. Every procurement Announcement is one: staff post none themselves.
_Avoid_: Imported announcement, procurement post

**Hidden** (ซ่อน):
Said of an e-GP Announcement staff took off the public site on purpose: it stays off until staff unhide it. Unpublishing one lasts only until the site next reads e-GP.
_Avoid_: Unpublished (for this meaning), closed

**Health Content** (ความรู้สุขภาพ):
Evergreen public-health knowledge for citizens.
_Avoid_: Health News, health article

**Health Report** (รายงานสุขภาพ):
A described report whose authoritative content is a Document.
_Avoid_: Health metric, dataset

**Document** (เอกสารเผยแพร่):
A public record about one authoritative published file, such as a form, guide, plan or report.
_Avoid_: File, attachment, media

**Basic Page** (หน้าเนื้อหาพื้นฐาน):
Standalone prose that fits no structured kind, such as a privacy notice.
_Avoid_: Page (alone), static page

## Services and facilities

**Service** (บริการประชาชน):
A citizen-facing service or procedure that the office provides, coordinates or points to, described as guidance.
_Avoid_: Using it for forms or guides (Documents) or for finding facilities (Health Service Directory)

**Health Service** (หน่วยบริการสุขภาพที่เกี่ยวข้อง):
A real health facility related to the district, such as a hospital or รพ.สต., under its own affiliation.
_Avoid_: หน่วยบริการในพื้นที่, หน่วยบริการใกล้บ้าน, หน่วยบริการในสังกัด

**Health Service Directory** (ค้นหาหน่วยบริการ):
The public way to find Health Services by area or name.
_Avoid_: Treating it as a Service

**Area** (พื้นที่):
An official administrative area, from province down to village, identified by its official code.
_Avoid_: Zone, region

**Health Topic** (ประเด็นสุขภาพ):
A shared classification of health subject matter used to group content.
_Avoid_: Category (for this meaning)

## People and the office

**Personnel** (บุคลากร):
A public directory record of a staff member's current public position and unit.
_Avoid_: Staff account, user, employee record

**Leadership** (ผู้บริหาร):
The Personnel who hold the office's executive positions, in Leadership order. A view of Personnel, not a separate kind.
_Avoid_: Executive profile, management type

**Leadership order** (ลำดับผู้บริหาร):
A Personnel's place among the Leadership, the lowest number first. A Personnel without one is not Leadership.
_Avoid_: Rank, executive rank

**Office Contact** (ข้อมูลติดต่อสำนักงาน):
The office-wide address, telephone, opening hours and official channels that citizens use to reach the office.
_Avoid_: Contact entity, contact record

## Feedback

**Feedback** (เรื่องร้องเรียน ชมเชย และเสนอแนะ):
A complaint about a service, a complaint of corruption, a compliment or a suggestion that a citizen sends the office through the website. It goes to the office's complaints officer by email; the website keeps none of it.
_Avoid_: Complaint (alone: it leaves out compliments and suggestions), case, ticket, submission

**Reference number** (เลขอ้างอิง):
The code a citizen receives for one **Feedback** when it is sent, and that the office's copy carries too, so that either side can name the Feedback without a name.
_Avoid_: Ticket number, tracking ID, case number

## ITA

**ITA** (การประเมินคุณธรรมและความโปร่งใส):
The Ministry of Public Health's yearly integrity and transparency assessment of the office (MOPH ITA), for which the website publishes each fiscal year's evidence.
_Avoid_: OIT, ITA page

**MOIT** (ตัวชี้วัด MOIT):
One numbered indicator of a fiscal year's ITA, such as MOIT 1, as that year's MOPH manual words it. Its number and wording can change from one year to the next.
_Avoid_: Section, ITA item, ITA topic

**Requirement** (ข้อกำหนด):
One numbered item of a MOIT that says what the office must publish, such as "1. คำสั่ง / ประกาศ ที่ระบุกรอบแนวทาง".
_Avoid_: Sub-indicator, ITA item

**Evidence** (หลักฐาน):
A file or link published under a Requirement to show that the office meets it.
_Avoid_: Attachment, Document (a separate kind)

**Round** (รอบการประเมิน):
One of the two points in a fiscal year by which Evidence must be published for the ITA: the 6-month round and the 12-month round.
_Avoid_: รอบ for a content period, such as a performance-evaluation cycle; quarter

## Presentation

**Homepage** (หน้าแรก):
A curated and automated view of existing content. It owns no content of its own.
_Avoid_: Landing content, homepage posts

**Featured** (เรื่องเด่น):
Existing published content chosen to headline the Homepage. A presentation choice, not a content kind.
_Avoid_: Banner, hero post, featured type

**Post page** (หน้าเรื่อง):
The page of one News, Activity or Health Content item: its header, its picture and its text.
_Avoid_: Post (for the item itself: say News, Activity or Health Content), article page

**One Page** (ภาพ One Page):
A portrait A4 sheet that staff make to tell one News or Activity in pictures and text; it is that record's picture, not a content kind of its own. A health infographic, such as the Department of Disease Control's dengue sheet in Health Content, is not a One Page, but shows the same way: whole on its own page and as Featured.
_Avoid_: Poster, banner, infographic

**Frequently Used Services** (บริการที่ใช้บ่อย):
The Services that staff pick to show on the Homepage for common citizen tasks.
_Avoid_: Popular services

**Quick Access** (เข้าถึงข้อมูล):
A staff-maintained set of shortcuts to existing destinations. It deliberately repeats navigation.
_Avoid_: Quick Links section, second sitemap

## Migration

**Legacy site** (เว็บไซต์เดิม):
The office's WordPress website at songhealth.moph.go.th that Songhealth replaces: a source to migrate from, never a model to copy. Its one "ประชาสัมพันธ์" stream holds News and Activities alike.
_Avoid_: Old site, เว็บเก่า

**Classification list** (บัญชีจัดประเภท):
The list, reviewed by people, that says what each Legacy site news, directive and procurement item becomes on Songhealth (News, an Activity, an Announcement of a given type, or a Document), with the Summary staff wrote for the current fiscal year's News and Activities. Its defaults come from the items' legacy categories.
_Avoid_: Mapping file, category map

## Operations

**Recovery Set** (ชุดกู้คืน):
Songhealth's whole database and every media file, taken together while nobody writes, with a record of what both held, from which one runtime is restored and checked. It holds no runtime secrets, which are recovered on their own path.
_Avoid_: Production backup, snapshot (it is not atomic); "backup" for the Legacy site's own backup on the WordPress host

**Operator** (ผู้ปฏิบัติการ):
The person who approves and runs every operational action on the Production host and answers for it; today the Product Owner. An AI agent may read the Production host's state, and changes nothing there until the Operator has approved the exact command (ADR 0012).
_Avoid_: Administrator (an Admin role), sysadmin, the Deployment account

**Deployment account** (บัญชี deployment):
The one unprivileged account on the Production host that owns Songhealth's production runtime and through which all its operational work is done. It is a means and holds no authority: only the Operator, or an AI agent with the Operator's approval (ADR 0012), works through it, and it reaches nothing of the host's other systems.
_Avoid_: Service account, deploy user, Operator

**Production host** (เครื่อง production):
The office's central server, on which Songhealth's production runtime runs beside the office's other systems. Songhealth owns only its own part of it.
_Avoid_: VPS (a word for buying one), production server, production-capable verification host

**Staging** (เครื่องซ้อม):
The place where a Release, a restore or a risky step is tried before the Production host. Today the rehearsal machine, a virtual machine on the workstation, plays it. It holds the seed, test data and content checked to be public, never a production Recovery Set or a production secret.
_Avoid_: UAT, test server, the development runtime

**Release** (รุ่นเผยแพร่):
One version of Songhealth made for production: an application image identified by its version, the commit it was built from and its digest, which the Operator approves before it is deployed.
_Avoid_: Build, deployment (the act of putting a Release on the host); "release" for an accepted feature reaching `main`
