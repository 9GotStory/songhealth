# Homepage — เว็บไซต์สำนักงานสาธารณสุขอำเภอสอง

> **Document ID:** 04-homepage
> **Status:** CLEAN REBASELINE v2.8 — CURRENT
> **Version:** 2.8
> **Last Updated:** 2 มกราคม 2570 (2027-01-02): Feature 021 #716, the page without a menu or a footer (§4, §12); #703, the Current Announcements in two groups
> **Depends On:** `00-website-foundation.md`, `01-information-architecture.md`, `02-content-model.md`, `03-sitemap.md`
> **Purpose:** กำหนด homepage information priority, sections, curation, responsive/accessibility behavior โดยไม่กำหนด component implementation หรือสร้าง homepage CMS subsystem

> **Feature 003 decision (Product Owner, 2026-10-29):** the Homepage includes a staff-maintained
> Quick Access section (§10.1) before the Contact Summary. Quick Access repeats navigation by
> design. It creates no content and no second sitemap.

> **Feature 004 decision (Product Owner, 2026-11-02; spec #121):** Quick Access may point to ITA
> (§10.1). ITA gets no Homepage section of its own.

> **Feature 006 decision (Product Owner, 2026-11-04; spec #144, #146 comment 6626919820):** the
> Homepage shows the same sections, in the same order, from the same sources at every width, and
> phones show them more compactly (§15). `docs/design/DESIGN.md` v1.0 records the layout.

> **Feature 007 decision (Product Owner, 2026-11-07; #190 comment 6707205912):** Quick Access B
> below 640 px keeps two cards to a row, with the label above and the arrow on a separate
> lower-right row (#194, §15). The taller phone cards are accepted; wider layouts are unchanged.

> **Feature 008 decision (Product Owner, 2026-11-11; spec #239 "Leadership strip"):** the Homepage
> gains a Leadership section between Frequently Used Services and Latest News (§3, §6.1, #243):
> the first three Leadership by the Leadership order staff already keep, each by name and current
> assignment, with one link to `/about/leadership`. The Homepage shows the latest five Activities
> at every width (§10, §15), and the Contact Summary shows no stand-in for a map, only the link
> that opens one (§11; spec #239 "Activities", "Contact Summary", #239 comment 6786631899; #247).
> Quick Access (§10.1) is unchanged. The header has no utility bar: it carries the search link on
> every page, and "ติดต่อเรา" is in the footer on every page and in the Contact Summary (§4, §11;
> spec #239 "Header (every page)", #239 comment 6786536858; #240, #250).

> **Feature 021 decision (Product Owner, 2026-12-24 to 2026-12-29; #692 comments
> 8097192458 and 8097715583, #692 comment 8062454817, #693 comment 8099520843, #694 comment 8110346911, #695 comment
> 8115974934, #697 comment 8132826995, #703 comment 8182471285):** the
> header holds the logo, the office's name, the search link and one button, "เมนู", whose panel
> shows the main navigation and "ติดต่อเรา", which leaves the footer (§4, §12; `03` §2; #693).
> The Homepage opens on the office's headline, the search and the Featured
> item, then Leadership, which Feature 008 had after the Services (§3). It has no Health Service
> Discovery section: the directory is reached from the menu (§9; #694). A Featured item without a
> picture shows its text alone (§17). A Quick Access shortcut may lead to another website, such as
> the Songhealth Data Center, in place of the Product Owner's answer of 2026-10-31 (#65 comment
> 6538358352, item 4), and says that it does (§10.1); its tiles go one to a row on a phone, in place
> of Feature 007's two; and a Service's summary shows at every width (§15; #695). Health Content shows
> as cards of words alone, without a picture (§8), and the Contact Summary also shows the email, the
> official channels and a link to the Feedback page (§11; #697). The Current Announcements stand in two
> groups, procurement and every other one, each with its own link (§7; #703).

---

# 1. Homepage Goal

Homepage ต้องช่วยผู้ใช้ตอบ 3 คำถามเร็วที่สุด:

1. ตอนนี้มีเรื่องสำคัญอะไร?
2. ฉันต้องการบริการ/ข้อมูลอะไรและไปต่อที่ไหน?
3. สำนักงานนี้คือใคร ติดต่ออย่างไร?

Homepage เป็น **curated + automated view** ของ canonical content ไม่ใช่ content repository ใหม่.

---

# 2. Principles

- Citizen First
- Mobile First
- Search easy to reach
- priority over completeness
- reuse canonical content
- staff workloadต่ำ
- no duplicate content ownership
- no page builder
- no AI/popularity/personalization ranking
- no auto-playing hero carousel
- accessibility by default

---

# 3. Homepage Order

Baseline order:

```text
Header / Navigation / Search
Headline / Search / Featured
Leadership
Frequently Used Services
Latest News
Current Announcements
Health Information
Activities
Quick Access
Contact Summary
Footer
```

Section อาจถูกซ่อนเมื่อไม่มี contentที่มีคุณภาพ ยกเว้น core navigation/search/contact/footer.

Exact visual grid/card compositionเป็น Design System concern.

---

# 4. Header / Navigation / Search

Header ใช้ navigation จาก `03-sitemap.md`.

Requirements:

- logo links to `/`
- Main navigationชัดเจน อยู่ในแผงที่ปุ่ม "เมนู" เปิด (`03` §2); ไม่มี utility bar
- Searchเข้าถึงง่ายทั้ง desktop/mobile: header มี link ไป `/search` ทุกหน้าทุกความกว้าง (`03` §2)
- `/contact` เข้าถึงจากท้ายแผงเมนูทุกหน้า (`03` §2) และจาก Contact Summary (§11)
- ไม่สร้าง mobile content/navigationอีกชุด
- keyboard/focus behaviorต้องเหมาะสม

---

# 5. Featured / Priority

Featured เป็น presentation curation ไม่ใช่ Content Type.

เลือกจาก existing public content เช่น News, Announcement, Health Content, Service, Activity หรือ Health Reportเมื่อเหมาะ.

Baseline:

- one primary itemเมื่อ sectionแสดง
- secondary itemsมีได้เล็กน้อยตาม design
- curated sourceต้องยัง published/public
- sourceที่ unavailable/expiredจนไม่เหมาะต้องหายจาก active presentation
- no duplicate detail route

**No automatic fallback algorithm is required in Version 1.** หากไม่มี curated Featured ที่เหมาะสม sectionสามารถย่อ/หายได้; Latest Newsยังให้ข้อมูลปัจจุบันอยู่แล้ว.

ไม่มี autoplay carousel.

---

# 6. Frequently Used Services

แสดง Service records ที่ประชาชนใช้บ่อย/สำคัญโดย manual curation.

ประมาณ 4–6 รายการเป็น guideline ไม่ใช่ schema constraint.

Card แสดงเฉพาะข้อมูลที่ช่วยเลือก เช่น name + concise description/icon.

Link ไป canonical Service route หรือ approved external journeyผ่าน Service record.

ไม่มี popularity analytics/AI ranking/forced replacement.

---

## 6.1 Leadership

- แสดง Leadership 3 คนแรกตาม Leadership order จากน้อยไปมาก ลำดับเท่ากันเรียงตามชื่อ เหมือน `/about/leadership`; มีน้อยกว่า 3 คนแสดงเท่าที่มี
- แต่ละคนแสดงรูป ชื่อที่แสดง และ current assignment; ไม่แสดง organizational unit และ public contact
- Personnel ไม่มีหน้าของตนเอง (`03` §5) จึงไม่มี link รายคน; มี link เดียวไป `/about/leadership`
- staff ดูแลผ่าน Personnel และ Leadership order ชุดเดียวกับ About; ไม่มี Homepage curation เพิ่ม
- section ซ่อนเมื่อไม่มี Leadership (§17)

---

# 7. News and Announcements

### Latest News
อ่าน News ที่ published ล่าสุดแบบ automatic ordering.

### Current Announcements
แสดง announcement ที่ยัง relevant/current ตาม domain dates/status.

แสดงเป็น 2 กลุ่ม (Product Owner, 2026-12-24 และ 2026-12-29: spec #692 "New rules" 1, #692 comment 8062454817, #703 comment 8182471285):
"รับสมัครงานและประกาศทั่วไป" และ "จัดซื้อจัดจ้าง". ประกาศอยู่ในกลุ่ม "จัดซื้อจัดจ้าง" เมื่อประเภทแรกเป็น
procurement; ประเภทอื่นหรือไม่มีประเภทอยู่ในอีกกลุ่ม. แต่ละกลุ่มแสดงไม่เกิน 3 รายการ ใหม่สุดก่อน
โดยไม่รวมรายการ Featured และมีลิงก์ "ดูทั้งหมด" ของตัวเอง: กลุ่มจัดซื้อจัดจ้างไป `/announcements?type=procurement`
อีกกลุ่มไป `/announcements`. กลุ่มที่ไม่มีรายการไม่แสดง; ไม่มีทั้งสองกลุ่ม section นี้ไม่แสดง.

Deduplicate itemที่ถูกใช้เป็น Featuredเมื่อทำได้ง่าย; ไม่สร้าง deduplication subsystemเพื่อ homepage.

Card ต้อง link canonical route.

---

# 8. Health Information

เป้าหมายคือ surface Health Content ที่มีประโยชน์ต่อประชาชน ไม่ใช่ทำ medical recommendation engine.

Baseline:

- staff อาจ curate current/seasonal Health Content
- ถ้าไม่ curate สามารถใช้ latest/recent published Health Content แบบง่าย
- card แสดงเป็นข้อความอย่างเดียว ไม่แสดงภาพ แม้รายการมีภาพ (Feature 021)
- overdue review metadataอาจเตือน staff แต่ไม่ auto-unpublish
- Health Report ไม่ถูกผสมกับ knowledge cardsโดย default
- no AI seasonal selection

---

# 9. Health Service Discovery

Homepage ไม่มี section ของ Health Service และไม่ duplicate directory (Feature 021, spec #692). ผู้ใช้เข้า
`/health-services` จากแผงเมนู (`03` §2) ซึ่งมี search/filter ของตัวเอง.

Homepage ไม่ทำ:

- full interactive map
- geolocation / near-me
- nearest-provider calculation
- live open-now engine
- full facility result applicationบน homepage

---

# 10. Activities

แสดงกิจกรรมล่าสุด 5 รายการที่ทุกความกว้าง (น้อยกว่านั้นเมื่อมีน้อยกว่า) โดย Activity Date เป็น primary ordering และ Published Date fallbackเมื่อไม่มี Activity Date.

ใช้ Featured Image หรือ simple visual fallback; ไม่บังคับ staffสร้าง artworkเพื่อเติม layout.

ไม่ทำ masonry/gallery carousel/photo wall บน homepage.

Link ไป canonical Activity route.

## 10.1 Quick Access

แสดงทางลัดจำนวนเล็กน้อยไปยัง canonical destinations ที่มีอยู่แล้ว เช่น เอกสารเผยแพร่ หรือข้อมูลสุขภาพ หรือไปยังเว็บไซต์อื่น เช่น Songhealth Data Center.

- staff ดูแลรายการและลำดับเองผ่าน native CMS primitive; composition เป็น evidence-driven value (`01` §17)
- ซ้ำกับ navigation ได้โดยตั้งใจ; ไม่สร้าง content หรือ sitemap ชุดที่สอง
- ชี้ไป ITA landing (`/ita`) ได้ แต่ ITA ไม่มี Homepage section ของตนเอง; ไม่ใช้เป็นทางเข้า scope ที่ deferred
- แต่ละทางลัดแสดงภาพตามปลายทางและ label จาก menu เท่านั้น; ทางลัดไปเว็บไซต์อื่นต้องบอกว่าออกจากเว็บไซต์นี้ ทั้งด้วย icon และข้อความสำหรับ assistive technology และเปิดใน tab เดิม
- section ซ่อนเมื่อไม่มีรายการ (§17)

---

# 11. Contact Summary

Homepage แสดงเฉพาะข้อมูลที่สร้าง confidenceและช่วยติดต่อเร็ว:

- office address summary
- main phone/contact
- office hoursเมื่อมี
- email และ official channels เมื่อมี
- link ที่เปิดตำแหน่งสำนักงานใน map app เมื่อมีพิกัด; ไม่แสดง map หรือภาพแทน map บน homepage
- link to `/contact` และ link to `/contact/feedback`

ใช้ sourceเดียวกับ Contact/office data; ห้าม duplicate fieldsเฉพาะ homepage.

Map link เป็น enhancement; essential address/contact textต้องอยู่ได้โดยไม่มีมัน.

ไม่แสดง personal contactของเจ้าหน้าที่โดย default.

---

# 12. Footer

Footer ช่วย orientation/trust/utility ไม่เป็น second sitemap. ทุกหน้าแสดงเท่ากัน ยกเว้นหน้าที่แสดงเมื่อเซิร์ฟเวอร์ขัดข้องซึ่งไม่มี footer (`03` §2, §17; Product Owner, 2027-01-01: #716 comment 8286006128 ข้อ 2) และมีเพียง:

- agency identification: ตราและชื่อสำนักงาน จังหวัดและกระทรวง
- privacy/PDPA: link ไปหน้านโยบายความเป็นส่วนตัว
- accessibility statement: link ไปหน้าการเข้าถึงเว็บไซต์

แต่ละ link แสดงเมื่อหน้านั้นเผยแพร่แล้ว. Navigation และ contact อยู่ในแผงเมนู (§4); official channels
ที่ดูแลจริงอยู่ที่ `/contact` และใน Contact Summary ของ Homepage (§11).

Cookie consent/bannerเกิดเมื่อ actual technology/privacy requirementต้องการ ไม่ใช่เพราะมี Cookie Policy document.

---

# 13. Homepage Data Ownership

```text
Homepage section        Source owner
Featured                relation/config → existing content
Services                Service
Leadership              Personnel (Leadership order)
Latest News             News
Announcements           Announcement
Health Information      Health Content
Activities              Activity
Quick Access            curated shortcuts → existing destinations
Contact                 office/contact owner
```

Homepage ไม่สร้าง duplicate copiesของ source records.

---

# 14. Admin / Curation

ใช้ native CMS primitive ก่อน:

- reference/relation picker
- menu/widget area
- structured configuration
- ordering fieldเมื่อจำเป็น

ไม่สร้าง custom Homepage application/page builderใน Version 1.

Staffไม่ควรพิมพ์ internal IDs/URLsสำหรับ canonical content; picker/referenceควร resolve destination.

Homepage edit/publish accessใช้ ordinary CMS roles/permissions; ไม่มี Homepage roleเฉพาะ.

---

# 15. Responsive Behavior

- same sections, in the same order, from the same sources at every width; phones show them more compactly (spec #144): below 768 px the Health Content cards show the Health Topic and the title alone, without the date and the summary (Feature 021). A Service's summary shows whole at every width (Feature 021). The latest five Activities show at every width (§10)
- ที่ความกว้างต่ำกว่า 640 px Quick Access แสดงทางลัดแถวละหนึ่งรายการ; ช่องสูงขึ้นตาม label ได้โดยไม่กำหนดความสูงตายตัว (`docs/design/DESIGN.md` §8.11)
- mobile order preserves information priority
- no separate mobile CMS configuration
- cards/grid collapseตาม available space
- primary contentไม่ต้อง horizontal carousel
- touch targets/readabilityเหมาะกับ mobile

Exact breakpoints/column countsอยู่ใน Design System (`docs/design/DESIGN.md` §6 และ §8).

---

# 16. Accessibility Contract

Homepageต้องรองรับอย่างน้อย:

- semantic landmarks/headings
- keyboard navigation
- visible focus
- logical DOM/read order
- sufficient contrast
- meaningful link text
- text not baked into images for essential meaning
- alt text for informative images
- labels/errors for forms/search
- no flashing/autoplay that interferes with access
- status communicated by text/semantics, not color alone
- maps/images have textual alternatives for essential information

Accessibilityเป็น implementation/QA quality requirement ไม่ใช่ separate approval workflowหรือ toolbar.

Target conformance should align with the accessibility standard adopted for the whole site; Homepageไม่สร้างมาตรฐานเฉพาะของตนเอง.

---

# 17. Empty / Invalid Content

Homepage must fail gracefully:

- curated sourceไม่ public → do not render the link/card
- optional sectionไม่มี valid items → hide/compact the section
- image missing → use text-first layout or simple placeholder
- map fails → retain address/contact

Do not fill empty slotsด้วย unrelated contentเพียงเพื่อรักษา layout.

---

# 18. Performance / SEO

- primary homepage content delivered as meaningful server-rendered/public HTML
- avoid JavaScript for static cards/navigation when unnecessary
- responsive images/lazy loading where appropriate
- main page metadata/site identity use current SEO/site settings
- no homepage-specific duplicate canonical content

Exact caching/image implementationอยู่ใน System Blueprint/implementation.

---

# 19. Explicit Non-Goals

Version 1 Homepageไม่มี:

- visual page builder
- drag/drop arbitrary sections
- per-device content
- AI ranking/recommendation
- popularity ranking
- personalization
- A/B testing
- auto-playing hero carousel
- near-me/geolocation engine
- full facility map/directory
- Homepage-specific workflow/audit system
- separate homepage database/model copies

---

# 20. Acceptance

Homepage baselineผ่านเมื่อ:

- priorityสอดคล้อง citizen tasks
- sections reuse canonical content
- staff workloadไม่ต้อง curateทุกส่วนรายวัน
- automated sectionsใช้ simple ordering
- curated sectionsไม่สร้าง duplicate content
- mobile/accessibilityยังใช้งานได้
- optional missing contentไม่ทำให้ pageแตก
- ไม่มี custom homepage subsystemที่ native CMS primitiveทำได้อยู่แล้ว

> **Homepage is a view, not a platform.**
