# Feature 018 prototype: the Feedback page, `/contact/feedback`

A throwaway prototype for Feature 018, built on 2026-12-09 against `main` at `49823ba`. It lives on
the branch `prototype/feedback-form` only; `main` keeps the decisions, not the code. It is static
HTML built by a script from the development runtime's own rendering of `/contact` (one GET
request), and the runtime never served it.

**It is the source of the look, not of behaviour.** Each rule of the built page belongs in the
feature's spec (#512), `docs/design/DESIGN.md` §9.12 and the code, ported from the spec with a
test (CODING_STANDARDS; #123 retro).

## The question

The grill of 2026-12-09 (Product Owner, shared understanding confirmed) settled a lean form: four
types, the details required and at most 3,000 characters, the name, telephone and email optional,
no attachment, a Reference number on screen, an email to the office's complaints officer and
nothing kept by the website (ADR 0010). It left one question to running code: what should the page
look like, inside the design system, at 375 and 1,440 px?

## What was built

`build.mjs` builds three pages, one per state, each with three variants switched by `?variant=` and
a floating bar:

| Page | State |
| --- | --- |
| `feedback-form.html` | the empty form |
| `feedback-failed.html` | a failed send: the alert, every value kept, no number |
| `feedback-sent.html` | the sent page with the Reference number |

| Variant | Layout |
| --- | --- |
| **A** "การ์ดฟอร์มเหนือขอบ" | `/contact`'s field and heading, the handling sentence in a pill under the lead, the form in one white card over the field's edge as `/contact`'s details card; the type as four icon tiles, two columns from `sm` and one below; the corruption note under the types; the contact fields open; "ติดต่อทางอื่น" under the card; sent: the card over the edge with the number |
| **B** "ฟอร์ม + แถบข้าง" | the form beside an aside holding the reply time, the other channels and the corruption channels |
| **C** "ทีละขั้น" | numbered steps 1 to 3, each its own white block, the types as described rows |

`shoot-all.mjs` captures every page in each variant at 1,440, 1,024, 768, 375 and 320 px with its
height and any overflow past the window. The error colour `#b42318` was not a token when it was
built: the design system had no alert colour, a question for the Product Owner.

The builders ran from `.tmp/prototypes/feedback-form/` of the clone, where the pages, screenshots
and contrast readings stay; this branch holds the builders and this record.

## The content

The demo dataset's alone, as the runtime renders `/contact`'s shell, and a made-up Feedback marked
"[ตัวอย่าง]" with a telephone of `08x-xxx-xxxx`. No Legacy site content.

## The verdict

The Product Owner, 2026-12-09 ("ตามแนะนำ"):

- **P1 = A**, the form in one white card over the field's edge.
- **P2**: two new tokens, `status-error` `#b42318` and `status-error-soft` `#fef3f2`, in
  `DESIGN.md` with the feature's pull request, their contrast measured.
- **P3**: the Reference number `SH-XXXX-XXXX`, eight characters from an alphabet without O, 0, I
  and 1.

Spec #512 builds the page from variant A and records what changed from the prototype: the handling
sentence follows the office's complaint manual (section 10) in place of the prototype's 15 days, the
counter is static ("ไม่เกิน 3,000 ตัวอักษร"), and the number is at H3 size below `sm` and never
breaks across lines (#512 comment 7557355131, items 3 and 4). #513 builds it, without the
prototype's placeholders, which neither the spec nor the Product Owner's answers list.
