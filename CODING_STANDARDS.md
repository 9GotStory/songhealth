# Coding standards

Judgement calls for review. The mechanical rules are enforced by the checks that CI runs on every
pull request: `npm run build:check`, `npm run typecheck`, `npm run lint`, `npm run test:node`,
`tests/operations/verify-foundation.sh --self-test`, `scripts/host/feedback-setup.sh --self-test`,
`npm run format:check`, `npm run knip`,
`npm run jscpd` and `npm run lint:shell`. `npm run lint` is ESLint with the rule set
`eslint.config.mjs` holds and says why (#471); the pre-commit hook runs it on the staged code
files. `npm run jscpd` fails on a new clone of 100 tokens or
more over 5 lines; `.jscpd.json` lists the clones that stay and why, and `.jscpd-baseline.json` records them.

## Comments

- A comment states the contract and the reason for it. A file header may cite the ticket and
  spec section that define its contract, such as `(#54; spec #51 "Public reads")`. History
  (review rounds, task-by-task changes, what an earlier version did) belongs in git and the pull
  request.
- When code relies on platform behaviour, the comment names the package, its pinned version and
  the source path, for example `emdash 1.1.0 src/api/schemas/settings.ts`.
  `tests/node/cited-source-paths.test.ts` checks that each cited path exists, and that a path
  found only in EmDash comes with its pinned version in the comment or in the file's header.
  Node's own modules are not files of the installation, and the check takes `lib/<name>.js` for a
  path in the repository: a comment cites one by its module and function, such as "Node 26.13.0's
  `_http_client` module, `socketCloseListener`", or by its document, "Node 26.13.0
  doc/api/net.md" (#633 retro).
  Review reads the cited source for each platform claim a changed comment makes: a claim the
  source does not show, or one without a source, is a finding (#124 retro: a routing claim cited a
  function that only serves error pages, and a comment said PostgreSQL refuses a five-digit year).
- A Songhealth helper, hook or plugin that does what EmDash might do names its native gap: its
  comment cites the fact in `docs/agents/emdash-1.1.0.md` that shows EmDash lacks it, and a
  missing fact is added there with its source path (CLAUDE.md "Platform-native first";
  `src/lib/navigation.ts` breadcrumbTrail is an example).
- A measured figure, such as a contrast ratio or a height, lives in `docs/design/DESIGN.md`; a
  comment, a rule or an ignore entry cites its section instead of repeating the number, so a new
  measure is one edit (#314 retro: the date tile's month, measured again, sat in six places). A
  figure an older comment repeats goes when a change touches that comment.
- A comment describes a part by the component or token it uses, such as "SectionHeading with the
  heart icon". It names another page only where a decision it cites does: "as the Homepage's
  Activities" turns false when that page changes, in a file the change never opens (#693 and #694
  retros). It holds for new comments and those a change touches.
- Code that departs from the spec or the current docs on a Product Owner decision cites the
  decision (issue and comment) where it departs, so a later change does not "fix" it back.
- Accepted Feature 001 and 002 files carry long historical headers. Trim them when a change
  touches the file, keeping only the platform claims checked again against the pinned source: an
  old header can be wrong, as #93 found a 401 that EmDash answers with 403 CSRF_REJECTED. The
  trim belongs to the ticket that touches the file, and its review reads it as that ticket's scope
  (Product Owner, #453 comment 7160143292). A ticket whose criteria name the only lines it may
  change leaves the rest of the file as it is, header included, and its pull request lists what
  it left (#454 comment 7162701597).

## Public pages

- Colours, type, radii, shadows and the page container come from the tokens in
  `src/styles/global.css`. A colour or type style that the tokens lack becomes a named token
  there, with its source, and `docs/design/DESIGN.md` §3.1 records it.
- Headings and titles are set in Mitr, the numbers in them too, and every other text and number in
  Anuphan, both served by the site itself (`src/lib/typefaces.ts`; spec #692 "Foundations"; Feature 021 #693). An `h1` to
  `h6` takes Mitr by itself, and a title that is no heading takes `font-heading`.
- The design's source is the code with `docs/design/DESIGN.md` (ADR 0007, Feature 006): a
  design change updates both in the same pull request. A page that departs from `DESIGN.md`, or a
  difference between it and a decision, is a pending confirmation (Product Owner, 2026-10-31: #64
  comment 6535747409). The Figma frame is history, described in
  `docs/design/homepage-concept-v1.md`.
- A colour keeps the meaning its token's comment states, such as accent-warm's status that needs
  attention. Emphasis inside text takes weight and text-primary, as search marks the words it
  matched (Product Owner, 2026-10-30: #63 comment 6518347225).
- Interface text the shell or a Homepage section shows (headings, link labels such as the footer's)
  comes from `docs/design/homepage-concept-v1.md` where it names one.
- Text and choices that follow an accepted page's precedent (the same kind of lead, label, empty
  state, page size or card) are accepted as built, and the pull request lists them under "Built on
  precedent". A choice with no precedent, a departure from the spec or the current docs, or new
  scope is a pending confirmation for the Product Owner (Product Owner, 2026-10-30: #59 comment
  6515274921).
- Status is stated in text; colour supports it.
- Icons are Lucide's (Product Owner, 2026-10-31: #51 comments 6536026977, 6536052180). An onward
  link on this site ends in `chevron-right` and a link that leaves it in `arrow-up-right`; on the
  Homepage a section heading's link, a group of Announcements' and a card take `arrow-right` (Product Owner,
  2026-11-11: #241 comment 6791096480), a text card aside, which has no icon (#697), and so do a hero's card (#698) and an Evidence on a MOIT's page (#710). An icon
  is decorative: Lucide hides it from assistive technology, and the text names the link or button
  (`docs/agents/lucide-astro-1.59.0.md`). Its size follows its role (Product Owner, 2026-10-31:
  #105 comment 6536890963): 16 px for a direction icon beside label or small text, 20 px for an
  icon that shows the action itself at the start of its button, such as the menu's or the
  download's, and 24 px on a shared card's corner; a Homepage card's `arrow-right` is 20 px, and so
  are the icons that open a row of its Contact Summary and the `arrow-right` of its buttons, as
  `docs/design/DESIGN.md` §5 lists. Its colour is a token, through `currentColor`.
  `tests/node/public-icons.test.ts` checks the mechanics: no typed mark or hand-drawn `<svg>` but
  the drawing components' in `src/components/drawings/` (`docs/design/DESIGN.md` §5.1; spec #692
  "Illustrations"; #694), and
  each icon from its own module, sized 16, 20 or 24 px, with `shrink-0`, and every icon inside a
  `<button>` at 20 px (#515 retro). A spec or ticket that names an icon size from a prototype is
  read against these roles before the build, and a size that departs from them is a pending
  confirmation.
- A title renders through `src/components/ThaiTitle.astro`, which keeps the Thai compound words of
  `src/lib/thai-title.ts` on one line (spec #144): every page's H1, every section heading, every
  card and row title, the Featured title, and the site title in the header and the footer. Body
  text, summaries and labels render as they are.
  `tests/node/public-titles.test.ts` checks the headings, and review checks the titles that are no
  heading, such as a Homepage Quick Link's label.
- A sentence built from inline expressions, such as words around a link, keeps its spaces inside
  the strings: Astro drops the whitespace between expressions written on separate lines. #513's
  failed alert read "หรือโทร054 000 000ในเวลาทำการ" with the spaces left to the markup's line
  breaks, and only the production image's screenshot showed it, since the development runtime
  cannot reach that state (#513 retro).
- An effect that holds a part back or moves it, such as an entrance or a reveal, follows
  `docs/design/DESIGN.md` §8.12: it runs only on a screen without a reduced-motion preference; it
  ends by itself within five seconds unless the visitor's scrolling drives it (WCAG 2.2 SC 2.2.2);
  a part that holds the keyboard's focus shows whole; and it changes no layout. A scroll-driven
  effect is written with longhands and sits inside its `@supports` query, which
  `npm run build:check` reads in the built stylesheet (#249 retro). A change to a scroll-driven
  effect's styles, or to a dependency that builds the stylesheet, shows in its pull request the
  lines of `scripts/check-built-reveal.ts`, the one check that reads the built page in a browser
  (`docs/operations/development-quadlet.md` "Production image check"; Product Owner, 2026-11-13:
  #276 comments 6842672237 and 6842873602).
- A change to the condition of a style that several parts share, such as a utility's selector, lists
  in its pull request the cases the old condition covered and the new one leaves out, each tried on
  every part that uses the style (#555 retro: `:has(:focus-visible)` in place of `:focus-within`
  let a press move a part whose other link held the keyboard's focus; the frontend gate found it
  after the build).
- What moves under the pointer moves inside the element that takes the hover: that element keeps
  its place as a `group`, and a child moves on `group-hover:`, so the hover does not end at the
  element's edge (`tests/node/public-hover.test.ts`). A card that rises still opens from every part
  of its resting place: its link reaches over the strip its surface left, as
  `src/components/ServiceCard.astro` does (#242 retro).
- A piece that takes the keyboard's focus and lies over two surfaces, such as a card over the deep
  field's edge, has its focus ring's contrast read against each (3:1, WCAG 2.2 SC 1.4.11), and
  its pull request states the readings of `scripts/measure-focus-contrast.ts`: the ring against
  the page under it, and against what lies beside it with focus. The suites check that a ring
  shows and is whole, and axe does not measure it against what lies behind: in #281 a card's
  `brand-primary` ring passed every suite at 1.89:1 on the field (#281 retro; Product Owner,
  2026-11-13: #281 comment 6848893055). Such a card takes `focus-ring-banded`, a white band on
  both sides of the ring (#283 comment 6854670042). `expectBlocksOverFieldEdge` (`tests/browser/public.helpers.ts`) fails a part over the
  field's edge whose ring meets the field past its own card without that band (#312 retro). The
  band is a `box-shadow`, so the element that carries it takes no `hover:shadow-*` unless
  `not-focus-visible` guards it, or the hover shadow drops the band while the element has focus
  (`tests/node/public-hover.test.ts`; #393 retro, #408).
- A link held to its lines carries the clamp itself (`line-clamp-2 w-fit` on the `a`), not its
  heading: the clamp's hidden overflow cuts the link's focus ring, which lies outside the link's
  box (#315 retro: axe's focus check failed the Document row's title).
- A part whose ring a larger piece draws around it gives up its own ring only where that ring is
  drawn: the search pill takes its field's ring through `:has()`, so the field's reset is
  `supports-[selector(:has(a))]:focus-visible:outline-none`, and a browser without `:has()` keeps
  the field's own ring (`src/components/SearchPill.astro`, `HeroSearch.astro`; Product Owner, 2026-11-24: #436 comment 7135305142;
  #436's frontend gate found the reset applied everywhere).
- `accent-warm` is small text only on `brand-dark`. On `brand-primary` and on the deep field,
  the one under a list's heading, `/search`'s and the 404 page's among them
  (spec #280 "The field under a heading"; spec #432 decisions 2 and 11), it is 4.10:1 or less,
  so small text there is `surface-base` (`docs/design/DESIGN.md` §3.2; Product Owner, 2026-11-11:
  #242 comment 6797113372, item 1). Every
  row's tile, a search result's on `/search` among them, is the light one (`RowTile`:
  `surface-soft`, its icon `brand-primary`; §3.2; spec #417 decision 12; spec #432 decision 10), which
  holds no `accent-warm`. An Announcement's date tile is its own (`DateTileRow`: §7.3; Feature 021 #702 to
  #704), and so are a file row's (`FileRow`: §7.3; #704)
  and a directory row's (`DirectoryRow`: §7.3; #706, #708), a MOIT's number in it `brand-dark` (#709).
- Pages work without client JavaScript. Something that opens without JavaScript opens in the flow of
  the page, but for the header's menu, whose panel lies over the page and hides once focus moves on
  into it (`docs/design/DESIGN.md` §7.4; Product Owner, 2026-12-26: #693 comment 8098093299). The site has three scripts, each an addition to what
  works without it, the first two inline. The Homepage's is its submit state, which a form does not
  need (spec #239 "Motion and loading"; `docs/design/DESIGN.md` §8.1): the search pill on
  `/search` and the 404 page has no submit state, and those pages no script (spec #432 "The search
  pill"). The Feedback page's is the copy button, on its sent state alone, shown only where the
  browser has the Clipboard API; without it the Reference number stays selectable text, and the
  form and the refused state have no script (spec #512 "Mechanism"; Feature 018 #515; §9.12).
  `tests/browser/public-shell.spec.ts` reads both. The third is the lightbox, on an Activity with
  photos and a Post page with a picture or a News' further pictures, whose links open the files without it; its library loads
  when a picture is first opened (spec #551; Feature 019 #552; §9.13), as
  `tests/browser/public-activity-photos.spec.ts` and `public-posts.spec.ts` read.
- A list or detail page reuses the shared pieces in `src/components/` and, once Feature 021's ticket
  has reached it, follows the shape of `src/pages/documents/`, whose list has a form in the hero's
  card, or of `src/pages/news/`, whose two lists share `NewsListPage` with chips in place of a form. That shape covers reads through EmDash's query functions, `?page=` and GET
  filters, `Astro.rewrite("/404")` for anything not visible, and the SiteLayout head props. A
  piece that two pages need moves into `src/components/` or `src/lib/`, as the search pill
  `/search` and the 404 page share (`SearchPill`; spec #432 "Scope of the change"). So
  does a page's title
  that another page shows as a crumb or link: one constant in its section's module, as
  `HEALTH_CONTENT_TITLE` is.
- CMS images go through EmDash's `Image` with a `sizes` that matches their box, in plain lengths
  (rem, px, vw), the ones the suites' `expectPictureFillsBox` reads (#285 retro: a `calc()` read
  as NaN). Image size evidence from the development runtime shows renditions that production does
  not serve (ADR 0003).
- A utility that changes with the width steps up with min-width variants alone, such as
  `pb-20 lg:pb-12`. Tailwind 4.3.3 writes a `max-*` variant's rules before the breakpoint
  variants' rules in the built stylesheet, so on one property a `max-lg:` loses to a `sm:` (#285
  retro: `pb-10 sm:pb-12 max-lg:pb-20` gave 48 px at 1,023 px where 80 was meant). A `max-*`
  variant fits a property no breakpoint variant also sets, such as `max-sm:hidden`.
- A state variant (`hover:`, `focus-visible:`, `group-hover:`) adds a pseudo-class to its
  selector, so it beats a breakpoint variant on the same property at every width. A state that a
  breakpoint turns off takes that breakpoint too: `hover:border-brand-primary
  lg:border-transparent lg:hover:border-transparent` (#396 retro: without the last class the edge
  showed under the pointer from 1,024 px). `tests/node/public-width-variants.test.ts` fails a class
  string with this pair, or with a `max-*` variant that a smaller breakpoint overrides.
- A CMS image or file is shown only while `src/lib/media.ts` (`availableMedia`,
  `downloadableFile`) says its media can be served, because Admin can delete a media item that
  content still uses. A rich-text body goes through `availableBody` before EmDash's
  `PortableText` renders it, which leaves out its images whose media is gone; `RichText.astro`
  does this. `tests/node/public-media.test.ts` checks both for EmDash's `Image` and
  `PortableText`.
- An `Image` that crops its picture (`object-cover`) passes `placeholder={false}`, so the crop
  keeps the picture's focal point in view: EmDash 1.1.0's placeholder drops it
  (`docs/agents/emdash-1.1.0.md` "Media"; #298). `tests/node/public-media.test.ts` checks it.

## Tests

Read "Every test", then the heading that fits the ticket's tests.

### Every test

- A helper that a second suite needs moves to a shared module: page checks (the 404 page, Thai
  dates, list titles, an image's load) to `tests/browser/public.helpers.ts`, native API fixtures
  (entries, media, terms) and refusal checks (`expectValidationRefusal`) to
  `tests/browser/cms.helpers.ts`, and a node test's builders to `tests/node/<area>.helpers.ts`,
  named as the browser suites name theirs (`tests/node/ita.helpers.ts` `fileBlock`). A clone
  `npm run jscpd` reports is resolved the same way; lines reordered or reshaped until the copy falls
  under its threshold still hold the clone (#344 retro: a Service's header test and a Health
  Report's).
- A case fails without the clause it is for. `node scripts/mutants.ts <module> <test> <list.json>
  <out-dir>` shows it for a module's clauses: it runs the test against a copy of the module for each
  clause changed, and prints the mutants no case notices (#631 retro: six tickets had each copied a
  script for this). For a module the test reaches by starting a command, the command's file is a
  fifth argument (#687 retro). A line holds more clauses than its removal shows: its place after the step it
  must follow, each argument against its neighbouring value, and each member of a list or object
  it builds. A mutant of each kind stands beside the one that removes the line (#644 retro: the
  ticket's nine mutants were all caught, and six of the reviewer's passed: a line moved, an
  argument shifted, a member dropped).
- A browser case fails without the style it is for: `scripts/style-mutants.ts <suite> <list.json>
  <out-dir>` runs each named case with one wrong style in the page and prints the styles no check
  notices (#697 retro: a date that may wrap passed at the three widths its case read). Each clause
  of a ticket that sets a look has one: a colour, a gap, a line kept whole, a title held to no lines,
  a part that stays still with reduced motion preferred. So has each part a clause says shows, once
  hidden and once moved from its place, such as a heading put after its cards (#698 retro: no
  case read the words over the chips, or that the cards stand under their heading).
- A case that says nothing shows in a place, such as no message where a card is left out, reads every
  word of that place. The count of one mark, such as `empty-panel`, passes while another sentence
  stands there (#714 retro: review found the Contact page's case read so).
- A case for a refusal reads the refusal's own message, such as the file and line it names, beside
  its exit status: a command that crashes, or is not there yet, exits 1 too (#527 retro: "stops where
  Gitleaks alone passes" passed in the red run, before the command existed).
- A test of a precedence rule, such as the longest listed word first or the newest entry first,
  gives its input in an order the rule must overturn, so the test fails without the rule (#145
  retro: a list already sorted longest first passed with the sort removed). A page that reads
  through EmDash without `orderBy` receives the newest first (`docs/agents/emdash-1.1.0.md`), so
  its browser test makes the entry the rule puts first before the other (#511 retro: two tie cases,
  one there since #61, made their entries in the rule's order and passed without the tie rule).
- Cases that read the same state one after another, such as a press by pointer, Enter and Space,
  each start from a state of their own, so a case that did nothing cannot pass on what the case
  before it left. A state that lasts until an event ("until the next press") is read again after
  time passes on the page's clock (`page.clock`), so a timer that ends it fails the test (#515
  retro: the review found Enter and Space read on the pointer's copied label, and the label read
  only at once).
- A test of code that reads two sources, such as a commit's staged lines and the tracked files,
  gives each source a case that only it holds, so the test fails when either reading is left out.
  A title that makes two claims has a failing run for each (#289 retro: a file both staged and in
  the working tree passed with the staged lines unread; the review that read the test found
  nothing, and the one that took the reading out did).
- A result that two causes can make, such as a part shown by its reveal or by the keyboard's focus,
  is read where only the cause under test can make it, and the evidence log holds a run that fails
  with that cause taken out, such as its CSS rule overridden (#385 retro: with the focus rule
  overridden, 24 of 27 cases still passed, since the focus had scrolled each part into the window).
- A new test's assertions that already hold before the change come before the one it must fail
  on, so the red run exercises them (#195 retro: a link-name check placed after the failing
  assertion expected a link the card does not have, and only review caught it). A loop over cases
  runs the cases that already hold first and the case the change creates last, even when that case
  was the first tracer (#198 retro: with the empty case first, the red run stopped before the body,
  source and topic cases ran). A browser run ends with "stopped short", the failed tests that had
  assertions after their failing line or failed inside a loop
  (`tests/browser/stopped-short-reporter.ts`): a red run's is empty, each test failing at its last
  assertion (#298 retro: two tests judged the new case first and two inside a loop). A shared
  helper that reads a structure the page lacks altogether, such as `testHeadingOnField` on a page
  before its deep field, stops at its first reading of it: the evidence log names those lines as
  such stops, and no other test stops short (#339 and #366 retros: the field's label and the
  empty-state loop).
- A test that reads the source to enforce a rule counts what it cannot read as breaking the rule:
  classes held in a constant, a list or a prop, a component imported under another name (#298
  retro: `tests/node/public-media.test.ts` first read only a tag's own text, so a cropped picture
  whose classes sat in a constant would have passed).
- A test that reads a committed file reads what the ticket holds fixed, and sets for itself a value
  the repository's own flow rewrites, such as the image the application unit pins or the package's
  version (#455 retro: `tests/node/release.test.ts` took the unit's `Image=` line for Feature
  001's, and the first pin, PR #480, needed a commit to keep it passing).
- A test that passes or fails by the clock, such as an answer "within the limit", is run before
  its first commit on one core shared with busy processes, and the evidence log holds that run:
  `taskset -c 0 node --test <file>` while seven of `taskset -c 0 sh -c 'while :; do :; done'` run.
  Many runs side by side on every core do not show it (#633 retro: 80 of 80 such runs passed, and
  0 of 4 on a shared core, where encrypting a 50 MiB body held the event loop past a 300 ms limit;
  the review found it).
- A rule with an edge is tested on both sides of the edge: a count such as "the first eight" or
  "eight or fewer" with eight and nine items, a breakpoint such as "from `lg`" at 1023 and 1024 px,
  and a place where something stops or starts with a fixture that reaches it. The spec's coverage
  line stays beside these (#147 and #148 retros: in both, review found an edge untested).
- The migration script is temporary and reads one known export (ADR 0008). A shape the export does
  not hold needs no rule or edge test of its own: it reaches the report or stops the plan, so no
  content disappears unreported. Review lists any other edge that only such a shape reaches as
  "not reached by the export" and leaves it (#180 retro: both follow-up reviews' logic findings
  were such shapes, and the real plan's counts did not move after their fixes).
- Logic that `tests/node` checks lives in a `src/lib` module, or a script's planning module such as
  `scripts/demo-dataset/plan.ts`, with no runtime import, because node:test loads it with plain
  Node: no `emdash`, no extensionless relative import. `src/lib/dated-lists.ts` and
  `src/lib/excerpt.ts` are examples; the module that reads through EmDash imports them. One
  exception: the migration script's reader, `scripts/migration/legacy-site.ts`, and its tests load
  EmDash's exported WXR parsers (Product Owner, #177 comment 6719251511, item 1) and its HTML
  converter package (Product Owner, #178 comment 6720200201, item 3), which plain Node loads. The
  reader also passes on EmDash's content hash for the verify command, which no test calls.
- A state the shared development runtime cannot produce, such as a failed read, is driven in
  node:test: the module that decides it takes the reads as a function, as
  `src/lib/search-matcher.ts` `searchOutcome` does (Product Owner, 2026-10-30: #63 comment
  6518347225).

### Browser suites

- Playwright's behaviour the suites rely on (a page that is leaving, route globs, page timers)
  is in `docs/agents/playwright-test-1.63.0.md`: read it before a test that watches a navigation,
  holds a request or waits on a timer.
- Public-page suites take `test` and `expect` from `tests/browser/public.helpers.ts`, so the
  third-party request guard runs. Each template's pages are checked at each of `VIEWPORTS`
  (1,440, 375 and 320 px) with `expectNoAxeViolations` and `expectVisibleFocusOnEveryStop`, and at
  320 px with `expectNoHorizontalScroll`; `testAccessibilityAndReflow` declares those tests. A spec
  or ticket that names another width adds checks at it (#147, #704 retros).
- A page shown without JavaScript is read with `shownWhole` (`tests/browser/public.helpers.ts`):
  `isVisible` counts a part held back at `opacity: 0` as shown (#344 retro).
- A card whose whole surface is one link joins the Homepage or list table of
  `tests/browser/public-cards.spec.ts`: one link named by its title, a press on the part a citizen
  points at (its picture, or the tile of the visual in its place), a press on its lower corner
  (`pressLowerCorner`, which reads the corner's radius), and Enter (#244 retro: a tile lay in
  front of the large News card's link, and no test pressed it). A card on a page with no entry
  behind it, such as `/about`'s destinations, takes the same three in its page's
  suite instead, each press through `pressInside` (`serviceCardAnswers`; #420
  retro: the cards reached review without them).
- Every page of a suite prefers reduced motion (`playwright.config.ts`), so a test reads a page
  that stands still. A test of something that moves only where motion is allowed, such as a card
  that rises under the pointer, allows it for its page with
  `page.emulateMedia({ reducedMotion: "no-preference" })` (`docs/design/DESIGN.md` §8.12). With
  motion allowed, what a scroll brings in is read after its reveal has ended: poll for it
  (`docs/agents/playwright-test-1.63.0.md` "Media and motion"). A part that waits below the window
  is read after the load and `pageDrawn` (`tests/browser/public.helpers.ts`): before the page's
  first frame it reads whole, and the test fails only as the first of its run (#378; the same
  section). That the keyboard's focus shows a part whole is read while the part still lies below
  the window, with `readFocusBelowWindow` (`tests/browser/public.helpers.ts`): `locator.focus()`
  scrolls the part into the window, where its reveal shows it with or without the focus (#385; the
  same section).
- Tests assert what people see and use: text, links, status and focus. A link or button is
  checked by its accessible name (`getByRole(…, { name })`, `toHaveAccessibleName`), which leaves
  out decorative `aria-hidden` icons. A `data-testid` marks only an element with no accessible
  role or name, such as a decorative mark.
- A state's look, under the pointer or with focus, is read on the element whose class sets it,
  such as a title's link rather than its heading, whose own colour never changes. A press that
  must open nothing goes through `pressInside` (`tests/browser/public.helpers.ts`), which fails
  when the point lies beside its target (#315 retro: two reads on the heading and a press outside
  a row's rounded corner passed whatever the row did).
- A border width with a fraction, such as a field's 1.5 px edge, is read as the stylesheet
  declares it with `declaredBorderWidth` (`tests/browser/public.helpers.ts`): Chromium reports a
  1.5 px border as 1 px in its computed style (#513 retro: a new test read the computed width and
  failed on a correct page).
- A test that changes shared runtime state (site settings, menus, plugin settings) saves it first
  and restores it in `finally`, and says what the native API cannot restore.
- A test whose fixtures lead an ordered list (newest first, a page boundary) dates them after
  every earlier test's fixtures and returns them to draft when it ends, so a later test's own
  fixtures lead in turn: `LeadingEntries` in `tests/browser/public.helpers.ts` holds them for the
  suite's `test.afterEach` (#314 retro: 2031 Announcements left published pushed the paging
  test's own off the first page, as #313's left the first page's by count).
- A gap that a margin on one item makes ("32 px under the featured card") is also read at the
  count where nothing follows that item: the list ends at its last item's box (#367 retro: the
  featured card's margin left 16 px under it with one leader, and only the review read the case).
- A spec sentence that lists parts, such as "the filter form, the empty state and the pager show
  at once", gets an assertion for each part, on a fixture that shows it: a pager needs more items
  than a page holds, an empty state a page past the last (#282 retro: #281's motion case for
  `/news` published too few News for a pager and opened no empty page, and its review passed it).
- A criterion that places parts, such as "on one line", "beside", "under" or "above", is asserted
  by the parts' boxes, not by their text, at the narrowest width the rule covers and with the
  longest content the runtime holds, such as its longest Health Topic (#283 retro: a card's "date,
  a dot and its label on one line" was asserted by its text and passed while every labelled card at
  320 px ran onto two lines). The assertion reads the spec's own word: "at its foot" is less room
  under the text than above it, where a stricter stand-in such as "in the lower half" fails at
  320 px on a card the spec allows (#284 retro: it cost a 24-minute repeat run). A synthetic
  file's type and size read "PDF, 2 KB", shorter than the demo dataset's longest, "PDF, 12.8 KB",
  so a test that places a download's words gives `uploadSyntheticPdf` 12,083 bytes, "PDF, 11.8 KB"
  (#317 retro: at 320 px the download broke "(PDF, 11.8" from "KB)", and only the frontend gate
  saw it).
- A fixture's label carries `SYNTHETIC_FIXTURE_MARK` before its words and a suffix after them,
  some 33 characters more than a real label, so a row of such labels can wrap where real ones
  would not. A
  measure between parts that a wrap may separate, such as the space between two chips, reads
  across rows as well as along one (#286 retro: two chips wrapped at 640 px and a "share a row"
  assertion failed).
- A test leaves nothing it can remove. A slug change leaves a native redirect after its entry is
  deleted, so the test deletes that too.
- A request for a missing page stays in EmDash's 404 log, which only clears as a whole. Such a
  request is deliberate and uses a synthetic path where it can. Every test request also carries a
  synthetic referrer (`playwright.config.ts`), so a miss whose path cannot carry the mark, such as
  a fiscal year's `/ita/2404`, still counts as the tests'. Where a native API can show the outcome
  first (a redirect list, an entry read), the test asks it before requesting the page.

### Host commands and evidence checks

- An evidence check that passes on a refusal, such as "unreachable from outside", asserts the
  refusal's own sign, such as the proxy resetting the connection after the TLS handshake with the
  site's certificate. A probe that never reached the target then fails. Where the target's refusal
  gives no sign the probe can read, such as a host whose proxy listens on no public address, the
  check's line names the sign to read on the target itself, and the procedure reads it there
  (`production-foundation.md` §10, the host's listeners; #466 comment 7382609343). A condition the run sets up
  for itself, such as a device that holds no passkey, is recorded as the starting point, never as a
  check (#457 retro: P3 passed on any error, and R1 could not fail).
- A shim's canned output for a tool's state, such as `podman inspect`, `systemctl show` or
  `journalctl`, is copied from a run of the real tool at the version the host runs, and the fixture
  names that run; a form no run has shown is written as untried. #459 retro: the T016 harness's
  podman shim gave `.ImageName` as the unit's `<repository>:<tag>@sha256:<digest>`, Podman 5.7.0
  and 6.2.0 report `<repository>@sha256:<digest>`, and C1 could not pass on any host while its
  self-test passed.
- A stand-in for a tool the command writes to, such as psql given a script on its standard input,
  reads that input before it answers, as the real tool does. One that answers first ends the
  command's write with EPIPE on a loaded machine (#590 retro: R13 failed once so).
- A stand-in answers one command line: its pattern holds every option and argument the command
  gives, and it refuses any other call (`exit 99`). A query that no test runs against the real tool
  is held, whole, to the text its probe ran (`tests/node/watch.test.ts`, the e-GP importer's runs).
  #686 retro: the psql stand-in matched the call's two ends alone, and seven mutants of the query
  and of psql's options passed.
- A fixture for a tool the script runs with a field list, such as `journalctl --output-fields`,
  holds only the fields that list asks for, passed through the script's own list (`asPrinted` in
  `tests/node/watch.test.ts`). #462 retro: the fixtures carried `_SYSTEMD_INVOCATION_ID`, which
  the script's `--output-fields` did not ask for, so the tests passed and drill D2/D9 on the
  rehearsal machine counted none of the application's errors.
- A command that starts other processes ends them on each way it can be stopped: Ctrl-C (INT),
  Ctrl-\ (QUIT), a closed terminal (HUP) and TERM, a signal that comes while a process is starting
  included, and its tests send each one. A container it waits on runs with `--init`: a first
  process that sets no handler of its own ignores TERM. #636 retro: the review found Ctrl-\ left
  every check running, a signal at a check's start left it running 12 s, and ShellCheck went on
  11–25 s after TERM.

## Exposure

A change that lets a network beyond loopback reach a runtime lists every address the server
behind it answers, each with the source that shows it, and review checks the change's filter
against that list. The list covers the app's routes, the framework's own endpoints and what they
fetch (Astro's `/_image` fetches a relative `href` on the server), the dev server's middlewares
(Vite's `/@fs/`, `/@id/`, `/__open-in-editor`, its root by path) and how the path is decoded before
routing (`/_%65mdash` reached `/_emdash`). In #238 the filter followed the ticket's list, and three
review rounds found these one at a time.

A command whose output must carry no row content and no secret writes a failed tool's own text
whole to an owner-only file beside the data it came from, and prints that file's path and the
tool's exit status. Where another process reads the data's folder, as the nightly run's prune and
the host's backup read a Recovery Set's, the file goes into a new private folder under the
temporary directory instead (`scripts/command-failure.ts` `keepErrors`, which the Recovery Set, the
validation content check and the recovery link share: #448, #461, #566). Only where no such file can be written does it print the
tool's text through a filter, and that filter names every message shape the tool writes, each with
its source. In #221 a filter of `pg_restore`'s standard error met a new shape in each of four review
rounds and still let two through, until #448 replaced it with the file.

Such a command writes an error it did not expect as the error's code, or its name, and its first
stack frames, never its message. The message can quote what the command read: Node's `JSON.parse`
quotes the text it could not read, line breaks included, and a file error names its path. The
stack starts with that message, as `<name>: <message>`, or `<name> [<code>]: <message>` for
Node's coded errors, so the frames are read after that exact head (`scripts/command-failure.ts`
`thrownWhere`). In #462 the first fix wrote the stack's lines 2 to 4, a message over several lines
filled them, and two more review rounds found the message and then the coded errors' head.

A file or a folder such a command reads is "not there" only on `ENOENT`. Any other error is named as
one that cannot be read, with its code (`thrownWhere`), and a check that rests on that file fails:
an empty answer in its place passes what nobody could see. `existsSync` gives that empty answer: it
is `false` under a folder that cannot be entered (Node 26.13.0). Review runs
`git grep -n -A3 -e 'catch {' -e 'existsSync(' -- 'scripts/*.ts'` and reads each hit in a command
this section covers for an error taken as "missing" or as an empty list. In #580 the watch passed
the copy off the host while it could not list the finished sets; like #575's `host.env`, that was
found by hand.

A check that judges from more than one reading, such as a file, a unit's state and a line of its
own request, has an answer for each reading it lacks: it fails or is not judged, and it passes only
what it read. A pull request that adds or changes such a check gives the answers as a table, one
row a reading, and review tries each row. A question to the Product Owner about one row asks the
rule for the whole table. In #631 the new check passed with "0 notices" while systemd did not
report the application's unit; the first answer named two readings, and the next review found the
same pass in two more.

A time such a command reads is one in the form its writer gives it, and any other text is wrong
content. `Date.parse` and `new Date` take a day out of other text: `notice 2026-12-25` reads as that
day and `A-TEXT 5` as one in 2001 (Node 26.15.1). A time Songhealth's own code wrote equals its own
`toISOString()` (`scripts/watch/plan.ts` `egpLastFinished`). Review runs
`git grep -n -e 'Date\.parse(' -e 'new Date(' -- 'scripts/*.ts'` and tries text that only holds a day
on each reading the change adds. In #686 such a text passed as the time of a finished run; the
readings from before it are #730's.

A tool that such a command, or `scripts/release.ts`, asks a question answers "no" only by the exit
its documentation gives that meaning: `podman image exists` exits 1 for an image that is not there
and 125 when it cannot open its storage (podman-image-exists(1), Podman 6.2.1), `grep` 1 for no line
and 2 for an error. Any other end, not starting included, is named as a tool that failed, with its
exit. A tool with one exit for both, as `git cat-file -e` with 128, never answers "no" by it. Review
runs this, and reads each hit and each caller of a helper it finds:

```bash
git grep -n -A3 -e 'status === 0' -e 'stdout ?? ""' -e '"stdout" in' \
  -e '"error" in [a-z]* ? undefined' -- 'scripts/*.ts'
```

The search for `catch {` reaches none of the tools #586 lists (#585 retro).

A tool that answers by what it prints answers "no" only once it could read its store.
`git cat-file --batch-check` prints `missing`, with exit 0, for a commit in a pack it cannot open
(git 2.56.1; `scripts/command-failure.ts` `holdsObject`), and `journalctl -o cat` prints nothing,
with exit 0, when it has no line (systemd 262). For each "no" the change reads, review asks for two
runs: the store closed in the form the host holds it, and exit 0 with nothing printed. In #586 the
probes closed loose objects alone, while the host's checkout, cloned from a bundle, is one pack
(#586 retro).

The command's exit status keeps its documented meaning on every failure path: the tool not
starting, the tool ending before it has read all its input (a broken pipe into it), and the file
not being written each end in the command's own refusal. In #461 a database container that was not
running ended `podman exec` first, and the uncaught `EPIPE` exited 1, the code for "validation
content remains"; the first review read the success path only. The command's own output not being
written (a full disk, a closed pipe) is such a path, reported by the exit status alone: it is an
`error` event on the stream, which no `catch` around the command sees, and Node exits 1 (Node
26.13.0, writing to `/dev/full`; #448 retro). `scripts/command-failure.ts` `outputLost` hears it,
so the command runs on and exits by its result, and `outputFailed`, asked just before the first
change, lets it stop there (#566). A tool that holds the command's own output is ended by SIGPIPE
once nobody reads it, also after its work was done, and its step then fails: such a tool is piped,
and the command writes what it printed, unless the tool hears a lost output itself, as
`recovery-set.ts` does (`scripts/deployment.ts` `piped`; #568 comment 7759888735). The host's alert
command is the exception: the nightly run and the watch leave it their output (Product Owner,
#575 comment 7760871834, decision 4).

`tests/node/lost-output.test.ts` holds each command that uses `scripts/command-failure.ts` to both:
it hears a lost output, and it pipes its tools but for those the test lists with a reason. Review
reads a reason the change adds there, and whether a new host command belongs under this section.

A check that rests on a tool, as `scripts/leak-check.ts` rests on Gitleaks, stops wherever the tool
passes an input it did not read. Its change lists those inputs from a probe of the pinned or installed
version, and each has a case or a line in the document that states the check's limits. Review tries to
slip one through the real command, and to make it print what it must not. In #527 the probe had shown
the tool's ignore file and a symlink before the first commit, the change answered them in part, and
two reviews told to try found more than ten other inputs.

A change that brings one command under this section reads its siblings too: review runs
`git grep -n -e '\.stderr' -e 'error\.message' -- 'scripts/*.ts'`, and each hit in a command whose
output this section covers is fixed or named in an issue. #448 fixed the Recovery Set command, and
two reviews of it did not see that `scripts/admin-recovery.ts` printed `psql`'s standard error
whole. The grep misses an error nobody catches: for each such command, review names where a throw
or a stream's `error` event ends that no handler of the command's takes, and checks that exit 1,
Node's own, is not a documented answer there. In #566 both reviews passed
`scripts/validation-content.ts`, which says "validation content remains" by exit 1 and so said it of
a dump it could not open (#566 retro). A module the command cannot load ends in Node's exit 1 before
any handler of the command's: that stands when the command's header states the limit (Product Owner,
#571 comment 7759295867).

## Operator commands

A command the Operator approves at its prompt, such as `scripts/deployment.ts`, shows its plan and
its refusals before it asks. Review reads each against the steps that run after the approval:

- Each line of the plan comes from the function its step runs, on the same inputs. In #463 the plan
  named the units that changed between the two commits, while the install copies each unit whose
  installed copy differs from the target commit's, and update 1 installed a unit its plan had not
  named (`scripts/deployment/plan.ts` `deployChanges` takes `installPlan`'s result).
- Each precondition that a step after the approval refuses on is refused before the ask. In #463
  an update of a stopped application asked, and after the yes ran its checksum and its load before
  its Recovery Set step failed, since the night's run takes no set of an application that is not
  running (`updateRefusals`; Product Owner, #463 comment 7254662611).
- A command whose exit status is its answer, such as `systemctl --user is-active`,
  `podman image exists` or `git diff --quiet`, is read as that answer on each exit its
  documentation gives one ("Exposure" has the others), never through a helper that takes every
  non-zero exit for a failure. In #463 such a helper dropped what `is-active`
  printed for a stopped unit, and the ending said the application was "unknown"
  (`scripts/deployment.ts` `activeState`).

Three review rounds of #463's code did not find these; the rehearsal machine did.

A command that changes a site or a host in several steps, such as `scripts/egp-switch-on.ts`, exits
0 only where it has read the outcome the step is for, as the person it is for meets it: a visitor's
answer from the address, not the row that should cause it. Its "already done" is that same reading. A
step that leaves the reading to a later command, as `redirect` does to `verify`, has the runbook run
that command next.
Review writes a table and tries each cell: one row a step, one column a state the step can start
from, which are the one it expects, its own run stopped half-way, its own run repeated, and each
other step not yet run, run or undone. Each cell either refuses before the first change, or ends in
the outcome, or exits 1 and names what is missing. In #687 three cells exited 0 on something else: a
second `delete-files` while a deleted file still answered, `put-back` under redirects that hid what
it brought back, and `redirect` to pages not yet imported. The steps' order in the runbook was the
only guard, and the rehearsal, which kept that order, passed.

A refusal, an exit status or a line that a host command gains has a case in
`tests/node/<command>-command.test.ts`, which runs the command itself with stand-ins
(`tests/node/host-commands.helpers.ts`). Its planning module's test does not reach the code that
reads git, podman or systemctl and turns their answers into the module's facts (#590). A ticket
whose Tests line leaves that case out for a command it changes goes to the Product Owner before
the first commit: review cannot settle a ticket against a standard. In #631 three review rounds
reported it, and the new lines of `scripts/watch.ts` reached `main` without a run.

A file a host step runs exists in the checkout that step names. A change that adds or edits one
after its Release's pin says where the host gets it. In #466, `scripts/host/preflight.sh` was
missing from 1.0.0's `deploymentConfigCommit` (`12bbece`), the checkout `production-foundation.md`
§4.7 step 1 runs from. `pinned` refuses a second commit (`scripts/release/plan.ts`), and the gap
reached `/pr` after two review rounds (#466 comment 7267709354). Review reads the path with
`git ls-tree <deploymentConfigCommit> -- <path>`.

Such a file also behaves as that checkout's version does: what a comment or a runbook says of it
names the Release it holds from, read with `git show v<version>:<path>`. A rollback with data runs
the previous Release's `recovery-set.ts`, and 1.1.0's has no #566 (#568 review).

## Documents

The current documents (`docs/website-modernization-docs/current/`) and `docs/design/` each give
one current answer (`00`'s Clean Rebaseline Rule). A change to them is reviewed for:

- **Citers.** Every citation of an amended section still holds what it is cited for, wherever it
  sits: another document, a code or test comment, a script. Grep the section's citers, such as
  `` `02` §18 `` and `02-content-model.md`: in #127, `06` §7 still cited `02` §18 for deferred
  guarantees after §18 became the ITA model. `tests/node/document-versions.test.ts` checks the
  cited versions, and `tests/node/removed-names.test.ts` the name of a component a commit removes,
  so that commit carries its citers' changes (#368 retro).
- **Sentences made false.** `node scripts/document-mentions.ts --before "## 13." docs/design/DESIGN.md
  <word>...` prints each place that names a page, a component or a prop the change touched, with the
  words around it whatever the line's length; each one still holds, or is corrected (#710 retro).
  The words include each shared component, icon, drawing and colour a page newly takes, whose lists
  of pages then miss it (#714 retro: four lists left the Contact page out).
- **Decisions.** A change that brings the documents into line with a decision greps each clause of
  the decision in its own words over `docs/` and `README.md`, beyond the ticket's summary of it. In
  #452 the ticket said "nothing is built on the host", the decision also said the host "never
  installs dependencies", and `wordpress-cutover.md`'s `npm ci --include=dev` reached the review.
- **Owners.** A rule that another section owns is pointed to, or restated with its owner's scope
  and conditions. In #127, `02` §18 widened `03` §11's slug rule, and `05` §7 said search finds a
  file where `08` §8 shows its MOIT. A look or a measure that another part shares cites the section
  that owns it ("§9.1's sizes"), in a code comment too: "as a Post page's" turned untrue in five
  places once those pages changed (#701 retro).
- **History.** The body states the current answer; history lives in the decision banners, and in
  `docs/design/DESIGN.md`'s change history.
- **Facts.** `docs/design/DESIGN.md` states what the code does at its head: each size, count,
  crop and breakpoint is read from the code, and each measure names its commit and script. A
  measure of the base taken by the ticket's new test names the commit the runtime served, where the
  test lives (its commit or pull request) and the widths it read. A claim that something is
  unchanged is checked against the base commit's code. In #150 a tablet change, a crop the Homepage
  does not show and a spec's figure in place of a measure reached review, and in #198 a measure
  cited the suite at the base commit, which holds no such measure. A token's row in §3.1 and a rule
  in §4 name the part or the kind of page that has it ("every item's page with the light hero"),
  and a page by name only where it differs: six commits of Feature 021 added a page to one such
  list, and #708's review found some ten behind (#708 retro).
- **What a suite reads.** A sentence that says what a suite covers names what it leaves unread, each
  part checked against the suite's cases (#711 retro: §9.12 said its suite "reads all of this", and
  the review found some ten measures no case read).
- **Preconditions.** A document that has staff rely on an Admin feature states who can use it and
  when it takes effect: the role it needs (`@emdash-cms/auth/src/rbac.ts`), its setup and warning
  states (`@emdash-cms/admin/dist/index.js`), and whether a later change reaches content that
  already uses it. In #127 the media-usage setup, and in #150 an Author's own-media limit and alt
  text copied at the pick, were missing from the first draft.
- **Amendments.** A feature or a standalone ticket that amends a current document bumps its
  Version, names the feature or the ticket and the date in Last Updated, which the pre-commit hook
  holds to the commit's day (#697 retro), and adds a decision banner
  after the earlier ones: "Feature N decision (Product Owner, date)", as Feature 003 (`c2ac189`)
  and Feature 004 (#127) did, or "<subject> decision (Product Owner, date; #<ticket> comment
  <id>)", as #169 did. It bumps the version once: a later change in the same feature, before the
  feature reaches `main`, keeps that version and that one banner (#128), which
  `tests/node/document-versions.test.ts` holds against `main`. A Release's merge of the
  integration branch into `main` before the feature's acceptance (#465) does not end the feature:
  its one version and banner stand until the merge that follows the Product Owner's acceptance
  (#468 comment 7604774579, item 4). The banner states the
  feature's direction and the decisions that amend the document's rules, such as a model change in
  `02`. In `docs/design/DESIGN.md` a ticket's own decisions go into §13's change history, one
  entry per ticket with its authority, and the banner stays as it is (#248 retro: #242 to #248
  each added an entry and none touched the banner). A standalone ticket's entry keeps the
  document's version and names the ticket in the Updated line, as #298's did. The feature's
  hand-off ticket alone rewrites the banner's sentence on which tickets build what, so it names
  every ticket and no page the feature has since built as still to come (#250 retro, #250 comment
  6841500044). On a feature's ticket branch the pre-commit hook holds the banner as `HEAD` has it,
  and the hand-off ticket commits its rewrite with `SONGHEALTH_BANNER_REWRITE=<ticket>` (#370
  retro: #366 and #367 each added a sentence to Feature 012's banner).
- **Model changes.** A field or collection added to `seed/seed.json` is listed in its resource's
  section of `02-content-model.md`, under the feature's banner (#248 retro: `02` §12 lacked the
  Service's icon until review).

A Markdown line may run to any width: Prettier leaves Markdown unformatted (`.prettierignore`), so
review reads a document's words and leaves its line breaks as written (#372 retro: a review of
lines over 100 columns cost seven rewraps, and `DESIGN.md` already held 70 such lines).

A record in `docs/evidence/` says what its evidence log shows, and no more. Each claim traces to a
line of the log or a run's output. Each cell of a coverage table names the check it rests on and
how far that check goes: a status code shows a status code, and what a log cannot show stays
unclaimed. A check reads as its result at its commit, never as a promise. In #151 four claims were
not in the log, and in #184 five went wider than their checks. A table of heights is the one
`scripts/evidence-branch.sh` printed and a text's lowest contrast a closing line of
`scripts/measure-text-contrast.ts`: review reads that each was taken whole and what its rows are
called, not each cell (#287 retro: 45 typed rows held one page under another's name).

A runbook in `docs/operations/` can be followed as written. Everything a step uses comes from an
earlier step or its Setup, and a step's check reads something its command prints. In #185 no step
brought the reviewed list to the host, no step took WordPress's backup, and a check compared
redirect counts with an inventory that holds none. A step that creates, removes or works past a
guard (a store's marker, the window's lock, the database's first-initialization authorization)
cites the rule that owns the guard and keeps it, in the runbook and in a script's message that
tells the Operator what to do, and each step's end state is read from the script the step runs.
A step's commands are copied from the script or transcript of the run that showed them, and a
command that run did not execute is written as untried: #459's §7.8, written again by hand, left
out the inputs' `export` and the read-back's command, which the run's script had. In #221 a review fix told dev to create a lost media marker by hand, which
`production-foundation.md` §5.3 forbids, and the corrected steps left out that the installer
starts the app.

A procedure the Operator may run on its own, days after the steps before it, such as a rollback or
a restore, carries its own setup: its `export`s, its `cd` and the environment its command needs.
Each placeholder names the command or the file its value is read from, and a machine reached
another way, such as the rehearsal machine's port and key, has that way in the step. In #463's run
from the runbook alone (AC7), the rollback had none of the update's `export` and `cd`,
`<deploymentConfigCommit>` named no source, and the copy lacked the rehearsal machine's port and
key.

A step that sends the Operator to a command after a failure covers every state the failure can
leave, and gives the command whole, its options included. Review holds each state against the code
that refuses the command, such as `rollbackRefusals` in `scripts/deployment/plan.ts`, and asks what
the command does where nothing refuses it. In #569 the step after a failed rollback said "roll
back". After a failed `rollback --restore` the plain `rollback` was accepted, and it would have
started the application on an empty or partial database (#592).

A runbook or an evidence page in `docs/operations/` that says how a system behaves names the run
that showed it: the ticket and its check, such as #457's W8. What no run showed is written as
untried, with what will try it: its ticket, or, for a step only an event or a rehearsal on a
schedule can try, that event or rehearsal by name. A step that Staging can try, and that its
ticket's criteria do not ask for, names the next restore rehearsal on Staging, and `lifecycle.md`
"The restore drill" names the step's section: the Product Owner gave that answer twice (#660
comment 8036622577, #674 comment 8048987120), so it is no longer a question (#674 retro). #665's
five untried steps named no ticket (#674 is theirs), and #660's named none where only a leak on
the Production host could try them: both went to the Product Owner as questions. A way of working the Product Owner approved as an
exception to a ticket's criteria is called that exception, with the decision's comment. In #457
the review found three statements wider than their runs: a passkey working across both browsers
in both directions, a passkey kept after the test profiles are deleted, and the recovery link
described as adding no way in.

In a record or a runbook, a claim over every run, such as "none", "each" or "all", is read again
against each run's output once the last run is in, and a claim about what a check reports cites
the check's rule and measures what that rule reads. In #463 `production-foundation.md` §7.12 and
the record said no check of the watch fell in an update's stop. The sentence was written before
AC7's two runs, and it measured from the stop to the readiness, where under §7.11 only a check
between the stop and the start reports a failure (`scripts/watch/plan.ts` `appReadyFinding`).
AC7's update then had a check inside its start.
