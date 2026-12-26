# System Blueprint — เว็บไซต์สำนักงานสาธารณสุขอำเภอสอง

> **Document ID:** 10-system-blueprint
> **Status:** CLEAN REBASELINE v2.12 — CURRENT native-only publication
> **Version:** 2.12
> **Last Updated:** 26 ธันวาคม 2569 (2026-12-26): Feature 020, the e-GP importer
> **Depends On:** `00-website-foundation.md` through `09-migration-plan.md`
> **Purpose:** กำหนด architecture ปัจจุบันที่ใช้ Astro + EmDash แบบ platform-native และเพิ่ม Songhealth-specific code เฉพาะ gap ที่พิสูจน์แล้ว
> **Implementation Authorization:** NONE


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

> **Feature 003 decisions (Product Owner, 2026-10-29):**
> - EmDash 1.1.0 full-text search is SQLite-only. On PostgreSQL, public search reads published
>   content through EmDash query functions when a search is made (§10, `docs/adr/0002`).
> - Public presentation uses Tailwind CSS v4 with the Figma Homepage Concept v1 tokens
>   (`docs/adr/0001`).
> - `/dashboard` is deferred from V1 (`03` §9).

> **Feature 004 decision (Product Owner, 2026-11-02; spec #121, `docs/adr/0006`):** ITA is in V1
> on the same foundation: a native collection with a blocks field, block types applied by the
> model-update step, and no subsystem (§15).

> **Feature 006 decision (Product Owner, 2026-11-04; spec #144, `docs/adr/0007`):** public
> presentation keeps Tailwind CSS v4 (`docs/adr/0001`). Its design's source is the code (the tokens
> in `src/styles/global.css` and the components) with `docs/design/DESIGN.md` v1.0, in place of
> the Figma Homepage Concept v1 tokens. No dependency or subsystem is added.

> **Feature 005 decision (Product Owner, 2026-11-06; spec #174, `docs/adr/0008`):** the WordPress
> migration is a temporary Songhealth script on EmDash's native APIs, not EmDash's WordPress
> import, and one final import that stops on an existing slug replaces the rerun guard (§16).

> **Feature 016 decision (Product Owner, 2026-11-25; spec #450, `docs/adr/0009`):** production
> runs on the Production host, an Ubuntu Server LTS machine that the office shares among several of
> its systems; Songhealth owns only its own account, units, volumes, secrets and Recovery Sets, and
> `docs/operations/production-host-contract.md` states what it needs from the host and what it
> gives back (§3, §3.1). The proxy is at the host's level (§3.1). Monitoring is split between
> Songhealth's own watch and the host's, and the watch's alerts go through the host's alert channel
> (§17; #468 comment 7403308859). A Recovery Set is taken every night and kept off the host (§18;
> the copy off the host approved on #450 comment 7550347033). A Release's image is built on the
> workstation only; the startup build inside the application's container stays (§3.1). Tickets #452
> to #469 built it, and #470 hands it over with an update and a rollback on the Production host. The production import and the cutover ran first, at the go-live of 2026-12-05
> (#450 comment 7429292308; `09` §18).

> **Upgrade decision (Product Owner, 2026-11-30; spec #506 D16, kept by #506 comment 8000751094):**
> an upgrade or a security patch of a pinned version is allowed once the Product Owner approves it.
> A fork and a vendor patch stay out. This replaces V1's line against every upgrade (§2, §24).
> `docs/operations/lifecycle.md` says how new versions are watched and how fast each is acted on.

> **Feature 020 decision (Product Owner, 2026-12-22 to 2026-12-25; spec #680, #680 comment
> 8050119826, `docs/adr/0013`):** procurement notices come from e-GP through a Songhealth plugin,
> the e-GP importer, which passed the Extension Gate (§22) and publishes e-GP Announcements
> itself (§7). Its requests go to one outside host, e-GP's, and no other (§19). #681 builds the
> plugin and its import path, which asks e-GP nothing; #684 builds the requests to e-GP.

---

# 1. Architecture Principle

> **EmDash-native first. Songhealth extensions only for demonstrated gaps.**

Clean Rebaseline v2.2 ยืนยันจาก adversarial review ว่า Songhealth ไม่ต้องมี application/domain/policy layer ของตนเองเป็น baseline; platform-native capability ครอบคลุมกลไกหลักส่วนใหญ่แล้ว.

การมี helper/module ที่ share กันในอนาคตเป็น code-organization decision จาก duplication/gap จริง ไม่ใช่ architecture layer ที่ต้องสร้างล่วงหน้า.

---

# 2. Technical Baseline

- Public runtime: **Astro SSR**
- CMS/Admin: **EmDash integrated in the Astro application**
- Language: **TypeScript**
- Database: **PostgreSQL**
- Media: **persistent native local storage supported by deployment; not immutable evidence storage**
- Pinned CMS: **EmDash 1.1.0; upgraded only with the Product Owner's approval; no vendor patch or fork**
- Runtime: **supported Node.js version compatible with selected Astro/EmDash release**
- Production container runtime: **rootless Podman (OCI containers)**
- Production service lifecycle: **systemd Quadlet**
- Production network boundary: **private Podman application network; PostgreSQL is not publicly exposed**

Pin dependency/image versions in implementation manifests, lockfiles and production deployment definitions. Do not use an unbounded `latest` image as the production contract. EmDash upgrade requires database backup, migration check and smoke/regression verification.

---

# 3. Runtime Shape

```text
Internet
   │
   ▼
HTTPS / Reverse Proxy
   │
   ▼
Production host (Ubuntu Server LTS, shared with the office's other systems)
   │   proxy at the host's level
   ▼
Songhealth's Deployment account: rootless Podman + systemd Quadlet
   │
   └── private Songhealth network
       │
       ├── songhealth-app
       │   └── Astro SSR + EmDash
       │
       └── songhealth-db
           └── PostgreSQL

Persistent host/volume storage
├── PostgreSQL data
└── public-publishable Media files
```

ไม่มี separate Songhealth backend, API server, Domain service, Policy service หรือ database ของ Songhealth CMS อีกชั้น.

## 3.1 Production Deployment Baseline

Production ใช้ **rootless Podman** เป็น container runtime และใช้ **systemd Quadlet** เป็น declarative lifecycle integration กับ systemd.

Baseline topology มีเพียง:

- application container: Astro SSR + EmDash
- PostgreSQL container
- persistent PostgreSQL storage
- persistent media storage
- HTTPS/reverse proxy ที่ระดับ host (ข้อ 8)

ข้อกำหนดขั้นต่ำ:

1. application และ PostgreSQL อยู่บน private Podman network เดียวกันตาม deployment configuration
2. PostgreSQL ไม่ publish port สู่ public network; รับ connection จาก application/deployment path ที่จำเป็นเท่านั้น
3. database data และ media ต้องอยู่นอก ephemeral writable layer ของ container และต้องคงอยู่เมื่อ replace/recreate container
4. secrets และ environment-specific configuration ไม่ bake ลง image และไม่ commit ลง repository
5. Quadlet/service definition ต้องกำหนด startup/restart behavior และ health/readiness verification ตาม capability ของ runtime
6. production image/dependency versions ต้อง pin ให้ reproduce deployment ได้
7. backup/restore ต้องกู้ข้อมูล PostgreSQL และ media ได้โดยไม่ขึ้นกับอายุของ application container
8. reverse proxy อยู่ที่ระดับ host และให้บริการทุกระบบบนเครื่อง: Caddy จาก official repository ของ Caddy โหลด certificate ของชื่อเว็บไซต์ที่ Operator วางไว้ และปิดชื่อ host ที่ไม่รู้จักที่ระดับ host โดยไม่แตะ site ของระบบอื่น. Songhealth เป็นเจ้าของ site configuration ของตนเอง: ตอบ `songhealth.moph.go.th` เท่านั้น ส่งชื่อนั้นเป็น `Host` คงที่ให้ application และจำกัดขนาด request body; ต้องรักษา HTTPS, forwarding headers, request limits และ security boundary ที่ระบบต้องการ (spec #450)

**Production host (Feature 016).** Production host คือเครื่อง Ubuntu Server LTS ที่สำนักงานใช้ร่วมกันหลายระบบ (`GLOSSARY.md`, `docs/adr/0009`). หนึ่งระบบมีหนึ่ง Linux account: Songhealth รันใต้ Deployment account ที่ไม่มี sudo, คง loopback port ของตนเอง, PostgreSQL ไม่ publish port และ environment, secrets, volumes และ Recovery Sets เป็นของ Songhealth เท่านั้น. Resource limits กำหนดต่อเครื่องนอก committed units. Repository นี้เป็นเจ้าของเฉพาะส่วนของ Songhealth (units, site configuration ของ proxy, scripts, timers, runbooks และ guided script ของ root steps ที่ Songhealth ต้องใช้) และไม่เก็บ address ของ host, private-network configuration, key, certificate, credential หรือสิ่งใดของระบบอื่น. สิ่งที่ Songhealth ต้องการจาก host และสิ่งที่ให้กลับอยู่ใน `docs/operations/production-host-contract.md`; infrastructure ของ host เป็น project แยกนอก repository นี้.

**Two builds.** *การ build Release* ทำบน workstation เท่านั้น: image สร้างจาก commit ของ `main` ที่ผ่าน CI และ checks แล้วย้ายไป host เป็น OCI archive; host ไม่ build image, ไม่ติดตั้ง dependencies และไม่มี development toolchain. *Startup build* เป็นอีกสิ่งหนึ่ง: ทุกครั้งที่ application container start, startup gate รัน build ของ application ภายใน container นั้นจากไฟล์ของ image เอง เพื่อ emit migration manifest ที่ gate ตรวจ (Feature 001 T013). Startup build คงอยู่ตาม architecture ที่ accepted แล้ว; "ไม่ build อะไรบน Production host" หมายถึงอย่างแรก และไม่ห้ามอย่างหลัง.

Development ไม่บังคับให้ทุก process รันใน container. Astro/Node tooling, Spec Kit และ AI agents รัน native บนเครื่องพัฒนาได้; ใช้ Podman ใน development เมื่อช่วยให้ database/runtime parity หรือ integration verification ชัดเจนขึ้น.

**Docker/Docker Compose ไม่ใช่ parallel production baseline.** หากมีเหตุผลต้องเปลี่ยน container runtime ในอนาคต ให้เป็น architecture decision ใหม่ ไม่ maintain deployment contracts สองชุดโดยไม่มี requirement.

---

# 4. Content Model

`02-content-model.md` เป็น semantic authority ของ Songhealth.

Map Content Types → EmDash collections/fields/relations/taxonomies โดยตรงเท่าที่เหมาะสม.

EmDash database model เป็น active runtime schema. Seed file ใช้ bootstrap/environment setup และ documentation intent; ไม่ถือเป็น automatic production migration mechanism.

Production schema change ต้อง:

1. backup
2. review impact
3. test against representative data
4. apply supported schema/content migration
5. regenerate types
6. verify public/admin paths

ไม่สร้าง ORM/domain entity layer เพื่อ mirror EmDash collections.

---

# 5. Admin CMS

ใช้ EmDash Admin เป็น primary admin surface ตาม `05-admin-cms.md`.

ใช้ collection labels/groups, field widgets, relations, menus, widget areas, settings และ plugins ก่อน custom UI.

Admin localization ใช้ platform translation mechanism. ไม่ fork Admin UI เพียงเพื่อ branding/Thai labels.

---

# 6. Authentication and Authorization

ใช้ EmDash native authentication + RBAC + ownership เป็น Version 1 baseline.

Native roles:

- Subscriber
- Contributor
- Author
- Editor
- Admin

Songhealth **ไม่สร้าง role hierarchy, Module Scope หรือ permission database ของตนเอง**.

Responsibility mapping:

- draft-only staff → Contributor เมื่อเหมาะสม
- staff ที่ publish content ของตนเองได้ → Author เมื่อเหมาะสม
- staff ที่จัดการ content ทั้งหมด → Editor
- schema/users/plugins/settings/import/backup → Admin

Exact assignment เป็น operational policy ของสำนักงาน ไม่ใช่ job-title automation.

หากอนาคตต้องจำกัดสิทธิ์ตาม collection/module จริง ให้เปิด architecture review ก่อน custom authorization.

---

# 7. Publishing

ใช้ EmDash native lifecycle:

- draft
- published
- scheduled
- live + pending draft revision
- unpublish
- Trash/restore/permanent delete
- revisions
- preview
- edit locking
- optimistic concurrency

ไม่มี custom Approval Workflow ใน Version 1.

Authorized publishers may Publish/Schedule immediately under EmDash native RBAC.
Draft-only staff Save Draft according to native permissions without a review queue,
article approval or Songhealth confirmation action.

Feature 002 uses native schema required/type/reference/cardinality validation on
create/save, and native publish/schedule checks. **No custom publication-validation
plugin, `content:beforePublish` or `content:beforeSchedule` hook is planned.**
Optional fields/taxonomies are staff editorial responsibilities, not custom
publication blockers. Native errors remain real refusals. Cross-record
availability/removal guarantees remain D-REF; ITA builds no historical guarantee (§15).

Domain metadata เช่น announcement expiry, health-service operational status และ document successor/expiry ไม่กลายเป็น universal CMS workflow states. ปีงบประมาณของ MOIT เป็น field ไม่ใช่ workflow state (§15).

One publisher is not a person: the e-GP importer (§22) creates, rewrites, publishes and
restores e-GP Announcements, and unpublishes one that staff made Hidden, through the native
content operations a plugin is given, with no lifecycle state of its own (`07` §3, `02` §6,
`docs/adr/0013`).

---

# 8. Public Routing and Identity

Astro owns public page composition/routes; EmDash provides routable collection metadata, stable internal content IDs, slugs and public URL resolution.

Version 1 ใช้ **slug-based canonical URLs** ตาม `03-sitemap.md`; ไม่สร้าง Songhealth Public ID อีกชุด.

EmDash content ID เป็น stable internal identity สำหรับ relations/automation ไม่จำเป็นต้องเป็น public URL segment.

Published slug changesใช้ native redirect behavior. Legacy/moved routesใช้ native redirects/404 log ก่อนสร้าง redirect subsystem เพิ่ม.

---

# 9. Public Content Reads

Astro SSR ใช้ EmDash query functionsโดยตรง.

Public collection readsต้องอ่าน published content. Draft previewใช้ signed preview flow ของ EmDash.

ไม่สร้าง Public REST API หากไม่มี external consumer จริง.

ไม่สร้าง generic repository/service wrapper รอบทุก query.

Feature-local helper สร้างได้เมื่อช่วย reuse presentation/domain calculation จริง เช่น formatting หรือ domain status label.

---

# 10. Search

Public Search ทำตาม `08-search.md`.

EmDash 1.1.0 built-in full-text search (FTS5 พร้อม trigram tokenizer) ใช้ได้เฉพาะ SQLite: `enableSearch` ปฏิเสธ PostgreSQL. Songhealth ใช้ PostgreSQL จึงไม่มี native search index.

Version 1 บน PostgreSQL: `/search` ฝั่ง server-side Astro อ่าน published entries ของ searchable collections ผ่าน EmDash query functions ขณะค้นหา, จับคู่ข้อความไทยแบบ substring และจัดลำดับ title > summary > body (`docs/adr/0002`). ไม่สร้าง Search Projection, index synchronization service, queue, database extension, dedicated search engine หรือ query ตรงต่อ internal tables.

ทบทวนเมื่อ measured latency กับข้อมูลจริงหรือ Thai search UAT ไม่ผ่าน. ทางเลือกรวมถึงการย้ายไป SQLite (native FTS5) ก่อนที่ production จะมีข้อมูลจริง.

---

# 11. Media

ใช้ EmDash Media Library + existing local storage adapter + available media usage tracking.
EmDash 1.1.0 media delete removes the row before storage cleanup without a required-published-usage
veto; native image replace can overwrite the existing key. Reporting/permissions/staff precautions
do not enforce Q3/Q4. Immutable historical assets and reference removal vetoes are deferred.

ไม่สร้าง DAM, media reference database หรือ protected-file delivery layer ใน Version 1.

Security boundary สำคัญ:

> CMS media storage is for public-publishable website assets, not confidential records.

หากอนาคตต้องมี private/protected file delivery ให้เป็น feature/security design ใหม่ ไม่แอบใช้ public CMS media เป็น private document store.

---

# 12. Relations and Reuse

ใช้ EmDash relations/reference fields สำหรับ shared structured relationships ตาม Content Model.

Use native relation/cardinality/value validation and the platform's supported entry mutations.
Those primitives do not guarantee published target availability through concurrent removal. A
before-hook preflight is outside the later handler transaction; native permanent deletion bypasses
the trash hook. Cross-record atomic enforcement and published-required-reference removal vetoes
are deferred from V1. Do not create a custom relationship service/locking subsystem to restore them.

Document/Media/Personnel/Organization/Health Service reuse ยึด model semantics ใน `02`; ไม่ duplicate data เพียงเพราะ presentation ต่างกัน.

---

# 13. SEO, Redirects and 404

ใช้ EmDash SEO features, sitemap/robots/canonical metadata และ redirect/404 facilities ก่อน custom implementation.

Astro page templatesยังรับผิดชอบ presentation และ canonical page semanticsตาม `03`.

Legacy WordPress route mappingใน `09` นำเข้าหรือสร้าง native redirect rulesตามความเหมาะสม.

---

# 14. Homepage

Homepage เป็น Astro presentation ที่อ่าน canonical CMS data.

ใช้ relations/menus/widget areas/structured configuration native ก่อน custom Homepage admin application.

ไม่มี page builder, personalization, A/B testing หรือ recommendation engine ใน Version 1.

---

# 15. ITA

ITA อยู่ใน V1 บน foundation เดียวกัน (Astro + EmDash 1.1.0 + PostgreSQL, native local-media mount, rootless Podman/Quadlet production contract) ตาม `docs/adr/0006`:

- collection `moit` ที่มี blocks field และ block types `ita_requirement`, `ita_file` และ `ita_link` อยู่ใน seed (`02` §18). Model-update step สร้าง block type ที่ยังไม่มีและ update block type ที่เปลี่ยนตาม fingerprint แต่ไม่ลบ เพราะ EmDash 1.1.0 ไม่มี route ลบ block type; block type ที่เลิกใช้จึงคงอยู่ และถูกเอาออกจาก allowed types ของ field. Verify ตรวจ collection, fields, allowed types และ block types
- `/ita`, `/ita/{fiscal-year}` และ `/ita/{slug}` เป็น Astro pages ที่อ่าน published MOITs ผ่าน EmDash query functions (§9); การจัดกลุ่ม Evidence เป็น feature-local helper ที่ไม่อ่านไฟล์ และหน้า MOIT ตรวจว่าไฟล์ serve ได้แบบเดียวกับไฟล์ของ Document
- Search อ่าน MOIT ขณะค้นหาเหมือน collection อื่น (§10) และดึงชื่อ Evidence จาก blocks ด้วย helper เดียวกัน เพราะ EmDash `extractPlainText` ไม่อ่าน blocks field
- ไฟล์ Evidence อยู่ใน native Media Library; PDF เป็น attachment ตามที่ EmDash serve
- ไม่มี ITA application, plugin, snapshot/media subsystem, historical-evidence guard, custom workflow หรือ upstream change

---

# 16. Migration

การย้ายจาก Legacy WordPress ใช้ script ชั่วคราวของ Songhealth (`scripts/migration.ts`) ที่เขียนผ่าน native APIs ของ EmDash ตาม `09-migration-plan.md` และ `docs/adr/0008`: content, media (upload ที่ content hash ซ้ำใช้ item เดิม), taxonomy terms ที่มาจาก seed และ native redirects. ไม่ใช้ WordPress import ของ EmDash ด้วยเหตุผลใน ADR นั้น.

Script เป็น temporary tooling ไม่ใช่ application layer และออกจาก repository พร้อม test เมื่อ WordPress ถูก retire.

**One final import:** มี final import เข้า production ครั้งเดียวหลัง content freeze และไม่มี delta. ก่อนเขียนข้อมูล script หยุดเมื่อ target slug หรือ legacy redirect มีอยู่แล้ว หรือ term ขาด และ final run ปฏิเสธเมื่อ Classification list ยังมีแถว "ต้องเลือก". Trial ทำบน development runtime ระหว่าง backup กับ restore. คำสั่งและผู้ทำอยู่ใน `docs/operations/wordpress-cutover.md`.

---

# 17. Traceability and Operations

ใช้ native revisions/authorship/timestamps และ operational logging เป็น baseline.

ไม่มี custom universal Audit Log subsystem ใน Version 1.

ถ้ากฎหมาย/governance requirement ระบุเหตุการณ์/retention ที่ native evidence ไม่พอ ให้เพิ่ม targeted audit logging หลัง gap review.

Runtime monitoringขั้นต่ำต้องเห็น:

- application/container health, restart and start failures
- Quadlet/systemd unit failures
- database/storage failures
- scheduled publishing problems
- migration failures
- public rendering/search errors

ไม่ Freeze monitoring stack.

**Feature 016: the watch is split.** ไม่มี monitoring stack (ไม่มี Prometheus หรือ Grafana). Songhealth เฝ้าดู service ของตนเองที่ล้มเหลวหรือ restart วน, readiness ของ application และ health ของ container, สถานะของ Recovery Set และของสำเนานอกเครื่อง, application errors จาก journal ของตนเอง, HTTP 5xx จาก access log ของตนเอง และรอบดึงของ e-GP importer ที่ไม่เสร็จครบ 14 วัน โดยอ่านจาก PostgreSQL ผ่าน container ของฐานข้อมูล (Feature 020, #686). Host เฝ้าดู CPU, memory, disk และวันหมดอายุของ certificate และส่งการแจ้งเตือนผ่านช่องทางแจ้งเตือนของ host เอง แทน email (Product Owner, 2026-12-04, #468 comment 7403308859). Songhealth แจ้งผ่าน alert command ของ host โดยไม่ใช้ sudo และส่ง weekly health report ผ่านช่องทางเดียวกัน. ทั้งหมดทำงานได้โดยไม่ต้องเปิด workstation (spec #450; `docs/operations/production-host-contract.md` ข้อ 4–5).

---

# 18. Backup and Recovery

Version 1 ต้องมี **complete, restorable PostgreSQL database backup + persistent media backup** ที่กู้กลับเข้าสู่ clean/recreated runtime และตรวจสอบความครบถ้วนของข้อมูลได้.

Full logical PostgreSQL backup/restore เป็น minimum baseline ที่เพียงพอได้ เมื่อพิสูจน์ได้ว่ากู้ database state ที่ระบบต้องใช้ครบถ้วนและผ่าน integrity verification. EmDash JSON backup/export เพียงอย่างเดียวยังไม่เพียงพอเป็น sole disaster-recovery backup เพราะไม่ครอบคลุม system state ทั้งหมดและ media files.

Physical base backup, WAL archiving, point-in-time recovery (PITR), replication-class recovery และ infrastructure ที่เกี่ยวข้อง **ไม่ใช่ mandatory Version 1 baseline**. เพิ่ม capability เหล่านี้เมื่อ accepted RPO/RTO, scale, operational risk หรือ current requirement อื่นพิสูจน์ว่าจำเป็น.

PostgreSQL data และ media persistence ต้องอยู่นอก ephemeral container layer. การ replace/recreate application หรือ database container ต้องไม่ทำให้ข้อมูลถาวรสูญหาย และ recovery verification ต้องพิสูจน์การกู้ PostgreSQL และ media กลับเข้าสู่ clean/recreated runtime ได้.

Runtime secrets/keys ที่จำเป็นต่อการใช้งานระบบหลัง restore ต้องมี independently protected recovery path. Secret values ต้องอยู่นอก Git, database/media backup artifacts, generated planning artifacts และ logs; recovery design ระดับนี้ไม่บังคับ secret-management platform เฉพาะราย.

ก่อน risky schema change, bulk import หรือ major upgrade ต้องมี restorable database backup และ restore verification ตามระดับความเสี่ยง.

**Feature 016: a Recovery Set every night, kept off the host.** Recovery Set (`GLOSSARY.md`: database และ media เท่านั้น) ถูกสร้างอัตโนมัติทุกคืนขณะ application หยุด และ application กลับมาทันทีที่ set บนเครื่องถูกสร้างและตรวจแล้ว; ระหว่างนั้น proxy ตอบ static HTML notice พร้อม HTTP 503. ค่าเริ่มต้น: 03:00 Asia/Bangkok ทุกวัน, เก็บ 7 sets บนเครื่อง, 30 daily และ 12 monthly นอกเครื่อง, recovery point 24 ชั่วโมง, recovery ภายใน 1 ชั่วโมงบนเครื่องเดิมและ 1 วันทำการบนเครื่องใหม่. Recovery times ทั้งสองเป็น target จนกว่า drill จะพิสูจน์. Songhealth สร้างและตรวจ Recovery Set ของตนเอง; การเข้ารหัสและการส่งออกนอกเครื่องเป็นของ central backup ของ host และ Songhealth ไม่สร้างกลไกสำเนาชุดที่สอง (`docs/operations/production-host-contract.md` ข้อ 3). Image archive ของแต่ละ Release, deployment record และ recovery instructions ถูกเก็บนอกเครื่องด้วย; secrets, certificate และ credentials ของ backup เอง Product Owner เก็บแยกต่างหาก. ส่ง production Recovery Set ออกนอกเครื่องได้หลัง data-governance approval เท่านั้น. Restore ถูกซ้อมอย่างน้อยทุกหกเดือน (spec #450).

---

# 19. Security

- HTTPS production
- secrets outside repository
- native server-side RBAC
- CSRF/origin protections ตาม platform
- safe rich-content rendering
- file type/size validation
- least-privilege DB/storage credentials
- safe errors
- dependency maintenance
- no confidential data in public CMS/media
- the e-GP importer's requests go to one outside host, e-GP's `process.gprocurement.go.th`, over
  HTTPS, and no other; its import path is the Administrator's alone (§22). They are made with
  Node's own `fetch`, and the importer's code holds the host (`src/lib/egp-source.ts`), which
  refuses any other and follows no redirect: EmDash's own request function for a plugin asks
  Cloudflare's DNS for the host's address before each request, a second outside host (#684
  comment 8071312175, answer 1). So the plugin declares no `network:request` capability, and
  the Admin's list of plugins does not say that it makes requests. Each request names the site's address
  and the office's public contact in its User-Agent

อย่าสร้าง security framework ซ้ำกับ platformโดยไม่มี gap.

---

# 20. Development and Configuration

Environment-specific valuesไม่ hard-code:

- host/domain
- database connection inputs/credentials
- auth provider secrets
- storage credentials
- proxy/deployment settings
- production container image references
- Podman network/storage names or pathsที่ขึ้นกับ environment

Use supported config/env mechanisms. Production container/service definitionsต้องแยก configuration ออกจาก secrets และหลีกเลี่ยง host-specific hard-code ที่ไม่จำเป็น.

## 20.1 Native Runtime Configuration Contract

Runtime/configuration contract ปัจจุบันของ Songhealth คือ platform-native contract ที่ Product Owner ตรวจสอบและอนุมัติแล้ว (T004 Human Gate architecture correction, 2026-10-07):

- Application PostgreSQL runtime: `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`
- EmDash migration connection: `EMDASH_MIGRATION_DATABASE_URL`
- Public origin: `EMDASH_SITE_URL`
- Application server: `HOST`, `PORT`
- EmDash secret: `EMDASH_ENCRYPTION_KEY`
- Native media storage ใช้ stable application mount path `./media` (persistent media volume ใน production จะ map มาที่ path เดียวกันนี้); media ไม่ได้ runtime-configure ผ่าน `MEDIA_DIRECTORY`

ข้อกำหนดของ contract:

1. Runtime PostgreSQL inputs และ migration URL ต้องระบุ intended database เดียวกัน; consistency check/evidence เทียบเฉพาะ non-secret identity components (host, port, database, user) เท่านั้น และต้องไม่พิมพ์ password หรือ full URL ออกมา
2. Secret หรือ environment-specific credential ใดๆ ต้องไม่ถูก serialize ลง build artifacts หรือ images; migration manifest ที่ application build/sync emit ต้องมีเฉพาะ secret-free target information ตาม native EmDash behavior
3. ชื่อ `DATABASE_URL` เดิมถูกแทนที่ด้วย contract นี้แล้ว และไม่ใช่ current configuration authority — การปรากฏของชื่อนั้นในที่อื่นเป็น historical/rejected context เท่านั้น

---

# 21. Testing Strategy

ทดสอบ **Songhealth configuration and assumptions**, ไม่ re-test EmDash internals แบบซ้ำซ้อน.

ขั้นต่ำ:

- Content Model mappings/required fields/relations
- public routes and canonical URLs
- draft vs published exposure
- role assignment scenarios
- scheduling/preview smoke tests
- Thai search UAT
- Homepage, ITA and retained V1 content behavior; ITA has no historical-evidence guarantee to test (`docs/adr/0006`)
- migration mapping and old-URL redirects
- production build/start
- rootless Podman + Quadlet deployment smoke test
- private database network boundary / no unintended public DB port
- container replacement with persistent PostgreSQL/media intact
- backup/restore readiness

Custom hook/helper ใดที่เพิ่มเพื่อปิด gap ต้องมี focused tests.

---

# 22. Extension Gate

สร้าง custom plugin/hook/helper/service ได้เมื่อ:

1. accepted Product requirement ทำไม่ได้ด้วย native capability/configuration
2. gap ถูก reproduce/อธิบายชัดเจน
3. extension เป็นวิธีที่เล็กที่สุด
4. มี test ของ gap

ถ้า native capabilityทำได้ ให้ใช้ native.

**The e-GP importer** (Feature 020; spec #680, `docs/adr/0013`) passed this gate:

1. the requirement: the office's procurement notices appear on the site without staff posting
   each a second time (spec #680)
2. the gap: EmDash has no importer from an outside feed: it imports content from WordPress,
   and a whole EmDash site into an empty one (`docs/agents/emdash-1.1.0.md` "Plugins and plugin
   settings")
3. the smallest way: one native EmDash plugin, the platform's own extension point for a
   route, a schedule, an outside request, content writes and the hooks after a save and a
   publication, from which it follows an entry's Hidden switch (`02` §6); it adds no collection,
   no queue console and no custom role, keeps the notices it has read and, for each address, the
   id of the entry it wrote and whether that entry is Hidden, in the plugin's own storage, and
   the position of its last run in the plugin's key-value store. Its weekly run is a task of
   EmDash's scheduler, and its pause switch is its one plugin setting, which EmDash gives the
   Administrator alone (`05` §3.3; `07` §5). Its import path asks for the
   native `plugins:manage` permission, the Administrator's alone, and its Admin page (`05` §3.3)
   for `content:publish_any`, the Editor's and the Administrator's
4. its tests: `tests/node/egp-announcements.test.ts` for the rule from a notice to its
   Announcement, `tests/node/egp-importer-writes.test.ts` for what it writes and for a step that
   fails part-way (#721), `tests/node/egp-source.test.ts` for the reading of e-GP and its one
   host, `tests/node/egp-run.test.ts` for a run's requests and its position, the weekly start
   and the pause switch, `tests/node/egp-importer-page.test.ts` for the Admin page's states
   (#684, #685), `tests/node/watch-command.test.ts` for the watch's alert when no run has
   finished for 14 days (§17; #686),
   `tests/browser/cms-egp-announcements.spec.ts` on the development runtime, and the runtime's verify check that the plugin is registered and enabled

---

# 23. Explicit Non-Goals

Version 1 ไม่มี baseline requirement สำหรับ:

- Songhealth Domain/Application/Policy Layer
- custom backend/API server
- custom RBAC/Module Scope
- approval engine
- custom revision/preview/lock system
- custom Search Projection/search engine
- custom redirect manager
- protected CMS media subsystem
- custom Admin SPA
- message broker/Redis
- microservices
- Kubernetes
- Docker/Docker Compose as a second production deployment baseline
- containerizing every development tool/process by default
- page builder
- custom audit platform

---

# 24. Decision Summary

- Astro SSR: **YES**
- EmDash Admin/CMS: **YES**
- PostgreSQL: **YES**
- Production container runtime: **rootless Podman**
- Production service lifecycle: **systemd Quadlet**
- Production host: **Ubuntu Server LTS shared with the office's other systems; Songhealth in its own Deployment account (`docs/adr/0009`)**
- Reverse proxy: **Caddy at the host's level; Songhealth owns its site configuration**
- Release build: **on the workstation only; the startup build inside the container stays**
- Monitoring: **split: Songhealth's own watch and the host's; the host's alert channel through its alert command (#468 comment 7403308859); no monitoring stack**
- Recovery Set: **every night, the application stopped; kept on the host and off it**
- Private app/database container network: **YES; no public PostgreSQL port**
- Docker/Docker Compose parallel production baseline: **NO**
- Kubernetes: **NO**
- Native EmDash RBAC: **YES**
- Module Scope: **NO baseline requirement**
- Formal Approval Workflow: **NO baseline requirement**
- Native lifecycle/revisions/preview/scheduling: **YES**
- Songhealth Public ID: **NO; use native ID internally + slug URL**
- Public search: **request-time read of published content through EmDash query functions (native FTS is SQLite-only; ADR 0002)**
- Custom Search Projection: **NO**
- Native relations/media/redirects: **YES, with documented native limitations; no Q3/Q4 enforcement claim**
- ITA: **YES (Feature 004): a native collection with a blocks field (`docs/adr/0006`); no historical-evidence guard**
- Published-required-reference removal veto / cross-record atomicity: **DEFERRED from V1**
- Upgrade or security patch of a pinned version: **YES, each with the Product Owner's approval (`docs/operations/lifecycle.md`)**
- Upstream-change pursuit / vendor patch / fork / custom history or relationship-locking subsystem: **NO**
- Runtime configuration contract: **native `PG*` PostgreSQL inputs + `EMDASH_MIGRATION_DATABASE_URL` migration connection + `EMDASH_SITE_URL` + `HOST`/`PORT` + `EMDASH_ENCRYPTION_KEY`; runtime and migration inputs identify the same intended database**
- Media storage path: **stable application path `./media`; no `MEDIA_DIRECTORY` runtime input**
- Named Songhealth Policy/Domain Layer: **NO baseline requirement**
- Feature-local helpers/hooks: **only for proven gaps**
- WordPress migration: **temporary Songhealth script on EmDash native APIs (`docs/adr/0008`)**
- Implementation authorization: **NONE**

> **Use EmDash as the CMS, not as a database behind another CMS architecture.**

> **The cleanest custom code is the custom code we never needed to write.**
