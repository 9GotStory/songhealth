# EmDash 1.1.0: verified behaviour

Facts the Songhealth pages and tests rely on, read from the installed package. Add a new fact under
its topic with its source path, relative to `node_modules/emdash/`. Before writing what a function
returns, call it with its edge inputs when plain Node can load it (#177 retro: `parseWxrDate`'s
fact was wrong twice, the first time hiding a crash). A fact about a set of places ("each route",
"every thumbnail") names the places it read, found with `grep -n`, and states the exceptions; a
spec's "Confirmed facts" line is read again at its source before it joins this file (#452 retro:
"falls back to the original once" left out the picker's selection tray, and "every passkey and
setup route" took in five routes that read neither function). Write a Songhealth file with a leading `./`
and another package's file from its package name. When the pinned version changes, re-verify every
line and rename this file: `./tests/node/package-facts.test.ts` checks that every
cited file exists and that the name carries the pinned version. The Admin bundle,
`@emdash-cms/admin/dist/index.js`, is formatted JavaScript of about 77,000 lines: find a function
with `grep -n 'function SidebarNav'` and read its lines with `sed -n '<from>,<to>p'`. Its source
map holds every original source file, named as in the Admin's repository, such as
../src/components/Sidebar.tsx:
`node -p 'const m=JSON.parse(require("fs").readFileSync("node_modules/@emdash-cms/admin/dist/index.js.map","utf8"));m.sourcesContent[m.sources.indexOf(process.argv[1])]' ../src/components/Sidebar.tsx`.
Cite the bundle, not an original source: the check above needs a file on disk. The host's `grep` is
ugrep, which refuses a long context pattern such as `.{0,200}x.{0,200}`: search one with
`python3 -I` and `str.find`.

## Public reads

- `getEmDashCollection` and `getEmDashEntry` return published entries, so pages pass no status.
  `getEmDashEntry` returns a draft only with a valid signed preview token or in edit mode
  (`src/query.ts` `resolveEmDashEntry`). A `getEmDashCollection` read stays published-only even
  then: it passes the filter's own `status`, and the loader defaults it to `"published"`
  (`src/query.ts` `getEmDashCollectionUncached`, `src/loader.ts`). `./src/lib/search.ts` relies on
  it.
- A failed read answers an error instead of throwing: `getEmDashCollection` gives
  `{ entries: [], error }`, and `getEmDashEntry` gives `{ entry: null, error }`, where `error` stays
  unset when the entry simply does not exist (`src/query.ts` `EntryResult`,
  `getEmDashCollectionUncached`; `src/loader.ts`). A read that ignores `error` shows an empty list or
  the 404 page instead of failing, so every read checks it. `./src/lib/search-matcher.ts`
  `searchOutcome` turns it into the search's failed state.
- A signed preview link carries its token in the `_preview` query parameter
  (`src/preview/tokens.ts`), so a redirect that keeps the query string keeps the preview
  (`./src/pages/pages/[slug].astro`).
- An entry's `id` is its slug and `data.id` is the database id. Taxonomy terms hydrate as
  `data.terms[taxonomy]`, ordered by label.
- A collection's `urlPattern` takes `{name}` placeholders, one per path segment
  (`src/schema/url-pattern.ts` `compileUrlPattern`). The resolver matches the path against every
  pattern and then loads the entry by the `slug` placeholder alone; another placeholder's value is
  not checked against the entry (`src/query.ts`, the lookup under `urlPatternCache`). The Admin's
  view link, the preview URL and the sitemap build an entry's address from the pattern.
- `data.publishedAt` keeps the first publication's time: a republish keeps the current value unless
  the request sets one (`src/database/repositories/content.ts` `publish`, `intendedPublishedAt`).
  `data.updatedAt` moves on every publish and also when staff save a draft of a published entry,
  because the draft revision's pointer sits on the same row (same file, the statement that sets
  `draft_revision_id` beside `updated_at`). A public read strips the revision pointers
  (`src/query.ts` `stripRevisionMetadata`), so neither value says when the live version last
  changed.
- `where` on a taxonomy name matches exact term slugs, ORed when given as an array. An unknown slug
  or an empty array matches nothing (`src/loader.ts` `resolveTermGroups`).
- `getTaxonomyTerms` counts each term's entries as the public site sees them, summed over every
  collection the taxonomy declares, and its options take no narrower collection scope
  (`src/taxonomies/index.ts` `getTaxonomyTerms`, `TaxonomyTermsOptions`;
  `src/taxonomies/term-counts.ts` `fetchVisibleTermCounts`). A count therefore cannot tell whether
  one list's entries carry a term of a taxonomy that several collections share, as seven share
  `topic` (`./seed/seed.json`). `./src/lib/terms.ts` `offeredTerms` asks for one published entry
  per term instead.
- A term made through the API takes the position after the last of its sibling group
  (`src/database/repositories/taxonomy.ts` `create`, `nextSortOrder`), the Admin's term list sets a
  manual order (`@emdash-cms/admin/dist/index.js` `TaxonomyManager`, `reorderTerms`;
  `src/api/handlers/taxonomies.ts` `handleTermReorder`), and `getTaxonomyTerms` lists terms by
  position, then by label (`src/taxonomies/index.ts` `loadTaxonomyTerms`). `./src/lib/terms.ts`
  `listTerms` sorts them by label in Thai order instead, so a public filter ignores that order.
- `where` on any other key filters the column:
  - an exact value, an array (IN), or a range `{ gt, gte, lt, lte }`;
  - range values are strings, and PostgreSQL casts them to the column type;
  - a `null` value is skipped, so no filter selects entries whose field is empty;
  - there is no substring (`LIKE`) match (`buildFieldConditions`), so the Health Service
    Directory's name filter reads every published Health Service and matches in code;
  - a reference field bound to a relation can be neither filtered nor sorted (`buildFieldConditions`,
    `findStoragelessQueryKey`).
- `orderBy` sorts by each field it names, in the order given, each a plain `field DESC|ASC`, and
  then by `id` in the first field's direction (`src/loader.ts` `buildOrderByClause`,
  `getPrimarySort`). On PostgreSQL, DESC puts NULLs first. An optional date therefore cannot sort
  with a publish-date fallback inside the query; `./src/lib/dated-lists.ts` sorts in code instead
  (ADR 0004).
- Without `orderBy`, a collection query returns the newest first, `ORDER BY created_at DESC, id DESC`
  (`src/loader.ts` `buildOrderByClause`, "Default to created_at DESC"). A test of an order the
  site sorts in code, such as `/about/personnel`'s, makes the entry the rule puts first before the
  other, so the rule receives the pair reversed (#511 review).
- `orderBy` on a text field sorts in SQL (`buildOrderByClause`), so by the database collation.
  The postgres 18.7 image that `./deploy/quadlet/songhealth-db.container` pins initialises it from
  the image's `LANG`, en_US.utf8 (glibc). On the development database (2026-10-30, under the 18.6
  image, whose glibc locale data 18.7's equals byte for byte: #665 comment 8015907698) it ordered
  กา, ไก่, ขา, เขียว, คน, โต๊ะ, แมว as `Intl.Collator("th")` does, leading vowels included, and
  `./tests/browser/public-services.spec.ts` checks a leading vowel in the Service catalog's order.
- Without a `limit`, `getEmDashCollection` returns every matching entry: the query has no `LIMIT`
  (`src/loader.ts`, `fetchLimit`).
- The object cache, a read-through cache of collection and entry reads, is off unless the
  integration configures `objectCache`; then `cachedQuery` only calls the loader
  (`src/object-cache/index.ts`, `src/query.ts` `loadCollectionCached`). `./astro.config.mjs`
  configures none, so every read reaches the database, and a search sees an unpublish at once.
- A boolean field is an `INTEGER` column, and the query functions hydrate it as `true`/`false`
  (`src/loader.ts` `mapRowToData`). A boolean `where` value binds as 1 or 0
  (`bindableFilterValue`), but the `WhereValue` type admits only strings, so
  `./src/lib/personnel-directory.ts` filters `public_visible` in code.
- An entry without a slug, such as a non-routable Personnel entry, takes its database id as its
  `id` (`src/loader.ts` `entryIdForRow`).
- A `number` field is a `REAL` column (`src/schema/types.ts` `FIELD_TYPE_TO_COLUMN`), which is
  `float4` on PostgreSQL: about 7 significant digits. A Thai longitude keeps 5 decimal places
  (`100.1234567` reads back as `100.12346`, about 1 m), enough for a map link; Songhealth's
  coordinates are text since #510 and #546, which keeps every place.
- No query returns distinct values or a count: a collection read answers its entries and, with a
  `limit`, whether more remain (`src/query.ts` `CollectionResult`). `./src/lib/documents.ts`
  `fiscalYears` walks down instead, and `./src/lib/moits.ts` reads every published MOIT for the ITA
  landing's years and counts.
- `getEmDashEntry(type, slug, { references: { field: true } })` adds
  `entry.references.field.entries`. A target resolves only while it is published, or is a draft in
  preview (`src/query.ts` `attachReferences`). If you pass explicit type arguments, pass the
  selection as the third one, `getEmDashEntry<"documents", DocumentData, { successor: true }>`,
  otherwise `references` types as `{}`.
- A reference field's page holds 50 targets by default and at most 100 with `{ limit }`, in the
  order staff linked them (`src/references/staged.ts` `REFERENCE_PAGE_LIMIT`,
  `src/references/resolve.ts`). Referenced entries come without taxonomy terms or bylines
  (`src/loader.ts` `loadEntriesByGroups`).
- **A draft's links** are saved beside the selection that was live at the draft's first save, and
  publishing applies the difference of the two to what is live (`src/api/handlers/staged-references.ts`
  `applyReferenceDiff`, `src/references/staged.ts` `mergeStagedReferenceBaselines`). An unpublish
  makes its draft from the live revision with that older selection still in it
  (`src/database/repositories/content.ts` `unpublish`), so links changed after it are compared with
  the wrong start: with A changed to B and published, then the entry unpublished, changed back to A
  and published, B stays (#712, seen on `/about`'s Documents). Written while the entry is published,
  the draft starts from the columns, which hold no such selection, with the live links read beside
  them (`src/emdash-runtime.ts`: `baseData` is `existing.data` without a draft, and
  `liveReferenceSelection`), and the links come out as saved.
- A field on the child side of a relation, such as a Service's `offering_facilities`, reads its
  targets in the order the links were created, not an order staff set
  (`src/database/repositories/relation.ts` `getParentsPageById`). Saving either side's field writes
  the same links (`src/api/handlers/relations.ts` `writeReferenceSelection`).
- A `url` field accepts only http, https, mailto, tel or a site-relative path
  (`src/schema/zod-generator.ts`, `src/utils/url.ts` `isSafeUrlFieldValue`). `isSafeHref`, exported
  from `emdash`, is the same check for rendering an href: a body's `link` mark renders its `href`
  through `sanitizeHref`, which keeps a site-relative address (`src/components/marks/Link.astro`).
- A body's HTML goes through sanitize-html (`src/utils/sanitize.ts` `sanitizeContent`) in two places:
  an HTML block without `isolated` (`src/components/HtmlBlock.astro`), and an embed with `html` that
  is no YouTube, Vimeo, video or audio embed (`src/components/Embed.astro`). An isolated block
  renders in a sandboxed frame instead. The tags, attributes, schemes and frame hosts it keeps are
  the `SITE_HTML_*` lists of `@emdash-cms/admin/dist/html-block.js`: no `style`, no `colspan` or
  `rowspan`, and an `iframe`'s `src` only for `www.youtube.com` and `player.vimeo.com`. What
  sanitize-html 2.19.0 filters differently from 2.18.0 under these lists is in #653 comment
  7992603318. No public page held either one on 2026-12-23.
- `extractPlainText`, exported from `emdash`, turns Portable Text into plain text
  (`src/search/text-extraction.ts`). It needs no search index, so it works on PostgreSQL.
- `Astro.rewrite("/404")` answers 404, and EmDash logs the miss (`src/astro/middleware/redirect.ts`).
  A slug change gets a native 301, which needs the collection's `urlPattern`.

## Media

- Upload with `POST /_emdash/api/media`, multipart field `file`. The allowlist is images,
  `video/`, `audio/` and `application/pdf` (`src/api/handlers/media-allowlist.ts`).
  - `deduplicate` defaults to true; send `"false"` to get a fresh asset (`src/api/schemas/media.ts`).
  - The storage key is `{ulid}{filename's extension}` (`src/astro/routes/api/media.ts`).
- An upload records an image's width and height: the form's `width` and `height` fields when the
  client sends them, else the size read from the file (`src/astro/routes/api/media.ts`,
  `src/media/enrich.ts` `enrichImageMetadata`).
  - The size read from the file is the header's, before an Exif turn: a photo taken with the phone
    held upright is recorded with its width and height swapped, where browsers show it turned
    (`enrichImageMetadata`'s own comment; read on an orientation 6 JPEG, 600 × 400 recorded and
    400 × 600 shown, #552). The Admin's own upload sends the size the browser shows, which wins
    (`@emdash-cms/admin/dist/index.js` `getImageDimensions` and `uploadMedia`, #696).
  - A file whose header it cannot read is stored without a size (`src/media/placeholder.ts`
    `readDimensions`), such as a JPEG with fill bytes before its first marker, which browsers show
    (#552).
- Saving an image or file field normalises the value. It keeps `id`, `provider`, `filename`,
  `mimeType`, the dimensions, `alt` and `meta.storageKey`, and drops `size`
  (`src/media/normalize.ts` `recordToMediaValue`). An image saved as `{ id }` takes its alt text,
  dimensions and placeholder from the library (`mergeProviderData`, which a save reaches through
  `src/emdash-runtime.ts` `normalizeImageValue`).
- An image inside a repeater item is normalised on save the way an image field is, so an item saved
  as `{ id }` takes its alt text from the library too (`src/emdash-runtime.ts`, the repeater
  sub-field loop beside the image fields).
- A picture picked in the Admin carries the media item's alt text from the pick
  (`@emdash-cms/admin/dist/index.js` `mediaItemToImageFieldValue`). A save fills an empty alt from
  the library only when it looks the media item up, which it skips while the value has its
  dimensions, storage key, file name, type and placeholder (`src/media/normalize.ts`
  `normalizeMediaValue`, `mergeProviderData`). So alt text added in the library after the pick
  usually stays off the picture until staff pick it again, as a focal point does (below).
- Editing a media item's details, such as its alt text or focal point, needs `media:edit_own` for
  an item the user uploaded, which an Author holds, and `media:edit_any` for anyone's, from Editor
  up (`src/astro/routes/api/media/[id].ts` `requireOwnerPerm`, `@emdash-cms/auth/src/rbac.ts`).
- An image block in a Portable Text body, as the Admin editor saves a picked media item, is
  `{ _type: "image", asset: { _ref: mediaId, url }, alt }`, where `url` is the media item's
  `/_emdash/api/media/file/{storageKey}` (`src/content/converters/prosemirror-to-portable-text.ts`
  `convertImage`, `src/astro/routes/api/media.ts` `addUrlToMedia`). A gallery block holds such
  images in `images`. The renderer takes `asset.url`, else a URL from `asset.meta.storageKey`, else
  the media id (`src/content/converters/gallery.ts` `resolveImageMedia`, `src/media/url.ts`
  `buildRenderMediaUrl`). `./src/lib/media.ts` `availableBody` reads the key the same way.
- An image block often has no size, and its alt text is the one of the day it was picked. A public page
  reads both from the library with `handleMediaGet(await getDb(), mediaId)` (`handleMediaGet` from
  `emdash`, `src/api/handlers/media.ts`; `getDb` from `emdash/runtime`), whose item has `width`,
  `height` and `alt`, each null when the library has none. `Astro.locals.emdash` offers no such read to a
  visitor without a session: it then holds the storage, `getPublicMediaUrl` and the page's plugin parts
  alone (`src/astro/middleware.ts`). `./src/lib/further-pictures.ts` (#699).
- An image block's `link` is `{ href, blank? }` as the editor writes it, or the bare address, as the
  WordPress converter leaves it until the entry is next saved in the editor
  (`src/content/converters/image-link.ts`). `./src/lib/body-pictures.ts` reads both (#699).
- `/_emdash/api/media/file/{key}` serves the stored file by key. Safe image, video and audio types
  are served inline; anything else is an attachment, and the header names no file
  (`src/astro/routes/api/media/file/[...key].ts`). `./src/components/FileRow.astro` gives the name with the link's `download` attribute.
- Deleting a media item has no in-use guard. It removes the stored file unless another media row
  shares the key, and content keeps the stale value (`src/api/handlers/media.ts` `handleMediaDelete`).
  Pages therefore check media through `./src/lib/media.ts`.
- EmDash tracks where a media item is used, in fields of every kind including blocks:
  `GET /_emdash/api/media/{id}?includeUsage=1` adds a usage summary and
  `GET /_emdash/api/media/{id}/usage` lists the entries and fields
  (`src/astro/routes/api/media/[id].ts`, `src/astro/routes/api/media/[id]/usage.ts`,
  `src/api/handlers/media-usage.ts`, `src/media/usage/content-fields.ts`). The Admin's media
  dialog shows it as a "Used in" tab, after a setup that indexes existing content, and the
  delete button sits beside it: the usage informs, it does not block (observed on the development
  runtime, 2026-11-02).
  - Until the list is complete, the tab's heading carries a warning icon whose tooltip says so,
    such as "Usage indexing hasn’t started.", "Usage is updating. Some content may not appear
    here yet." or "Usage may be out of date.". While the setup is incomplete, the Media Library
    shows a banner, "Set up media usage tracking" and later "Media usage tracking is indexing
    existing content", whose button opens `/settings/media-usage`
    (`@emdash-cms/admin/dist/index.js`). Advancing the setup needs `schema:manage`, which only the
    Administrator role holds (`src/astro/routes/api/admin/media-usage/activation.ts`,
    `@emdash-cms/auth/src/rbac.ts`).
  - In the Admin, indexing advances only through `POST /_emdash/api/admin/media-usage/progress`,
    which the `/settings/media-usage` page sends in a loop while it is open and visible, until it
    reads "Media usage tracking is ready" (`src/astro/routes/api/admin/media-usage/progress.ts`,
    `@emdash-cms/admin/dist/index.js` `requestProgress`). The route
    `POST /_emdash/api/admin/media-usage/repair` also indexes every collection or one, with
    `schema:manage`, but the Admin never calls it
    (`src/astro/routes/api/admin/media-usage/repair.ts`, `src/media/usage/content-repair.ts`).
  - While tracking is active, a schema change marks a collection's coverage stale, and the warning
    and the banner return until indexing runs again, each through
    `src/media/usage/schema-invalidation.ts` `invalidateContentMediaUsageSchemaChange`:
    - creating, changing or deleting one of its fields (`src/schema/registry.ts` `createField`,
      `updateField`, `deleteField`);
    - a change to the fields of a block type that one of its blocks fields allows or retires: an
      update of the fields (a label alone does not count), a seed's version applied, or another
      version activated (`src/schema/block-type-registry.ts` `updateBlockType`,
      `applySeedBlockType`, `activateVersion`, `listAffectedCollections`).
- The storage adapter offers `exists(key)` and `download(key)`, which returns
  `{ body, contentType, size }` (`src/storage/local.ts`, `src/storage/s3.ts`).
  - A missing key throws code `NOT_FOUND`.
  - On local storage, `list` reads the whole directory.
- EmDash exports no function for the address of a media value's stored file. Each request's
  `Astro.locals.emdash.getPublicMediaUrl(key)` resolves a storage key through the storage adapter,
  which on local storage gives `{baseUrl}/{key}`, `/_emdash/api/media/file/{key}` as
  `./astro.config.mjs` configures it (`src/media/url.ts` `createPublicMediaUrlResolver`, set in
  `src/astro/middleware.ts`; `src/storage/local.ts` `getPublicUrl`). `Image` builds a picture's own
  address with the internal `buildRenderMediaUrl` (`src/components/EmDashImage.astro`
  `buildLocalImageUrl`). `./src/lib/media.ts` `mediaFileHref` and `downloadableFile` use the
  resolver.
- `Image` from `emdash/ui` builds a local URL from `meta.storageKey`, else from `id`
  (`src/media/url.ts` `buildRenderMediaUrl`). A production build authorises no media source for
  Astro's image service, so production serves originals (`src/astro/integration/index.ts`;
  ADR 0003).
  - Only `astro dev` registers the host-agnostic pattern `{ pathname: "/_emdash/api/media/file/**" }`.
    A build registers the storage's `publicUrl` host, which local storage lacks, and the site's
    origin only when the site URL is known at build time (`src/astro/integration/index.ts`
    `buildImageRemotePatterns`).
  - EmDash wraps Astro's `/_image` endpoint. For an `href` under `/_emdash/api/media/file/` with a
    key of `[A-Za-z0-9._-]`, it reads the bytes from storage and never fetches the URL. Any other
    `href`, and any `href` while storage is unavailable, goes to Astro's stock
    `astro/assets/endpoint/generic` (`src/astro/image-endpoint.ts`, `src/media/image-endpoint.ts`
    `matchInternalMediaKey`). The production container therefore
    answers `/_image` for media with a sharp rendition, though its pages never ask for one (#67
    comment 6558376075).
  - Astro 7.4.14's stock endpoint fetches any other relative `href` from the server, on the
    request's own origin and with its headers (`astro/dist/assets/endpoint/generic.js`). In
    `astro dev`, `/_image?href=/_emdash/api/setup/dev-bypass&w=64` would therefore call that GET
    route, which applies the seed again. The Thai search UAT's proxy refuses every `/_image` whose
    `href` is not a media file (`./scripts/uat-proxy/policy.ts`, #238).
  - The Admin asks `/_image` for its own thumbnails, as WebP of a local media file's same-origin URL:
    80 px wide in the Media Library's list rows and its selection tray, 400 in the media browser's
    items (the library's and the picker's), 1,200 in an item's detail panel
    (`@emdash-cms/admin/dist/index.js` `getMediaThumbnailUrl`, `MEDIA_THUMBNAIL_WIDTH`,
    `MEDIA_DETAIL_PREVIEW_WIDTH`; `MediaListItem`, `MediaSelectionTrayItem`, `MediaBrowserItem`). A Media Library page holds 35 items by
    default (70 or 90 on request, `MEDIA_BROWSER_PAGE_SIZES`), and a picker page 12
    (`PICKER_PAGE_SIZE`). Where a rendition fails to load, the media browser's items, the list
    rows and the detail and focal-point previews swap to the original once
    (`fallbackToOriginalThumbnail`), so a proxy that refuses `/_image` costs each of those pictures
    one refused request before its original shows. The selection tray's 80 px thumbnail has no
    such fallback and stays broken (`MediaSelectionTrayItem`). Only a picker that takes several
    pictures shows the tray: the rich-text editor's gallery block and the gallery's detail panel
    (`PortableTextEditor`, `GalleryDetailPanel`, `multiple: true`). The tray's broken icon was seen
    on the development runtime with every `/_image` request answered 403 (#458 comment 7209607314);
    Songhealth's proxy therefore redirects a thumbnail of the site's own media file to that file
    instead of refusing it (`./deploy/caddy/songhealth.caddy`).
  - The middleware gives `/_image` its storage with no runtime init and no setup probe, so a
    container with no database and no media volume still has storage: a safe key answers 404 with
    nothing fetched (`src/astro/middleware.ts` `isImageEndpointRequest`, `tryGetStorage`; #183
    comment 6734787212).
  - A picture's rendition and its original both answer with
    `Cache-Control: public, max-age=0, must-revalidate` and no validator, so a browser downloads
    them again on every visit and a rendition is encoded again (`src/astro/image-endpoint.ts`,
    `src/astro/routes/api/media/file/[...key].ts`, `src/media/image-endpoint.ts`
    `MUTABLE_MEDIA_CACHE_CONTROL`; #183 comment 6734787212).
- `Image` loads lazily unless given `priority`, which makes it eager and adds
  `fetchpriority="high"`. The attributes it is given come after that default, so a passed `loading`
  wins (`src/components/EmDashImage.astro`). `./src/components/CardPicture.astro` loads a list's
  first row that way.
- `Image` writes the value's dimensions as the `width` and `height` attributes, so its box takes
  the picture's shape before the file loads, and writes the value's placeholder (a blurhash, else
  the dominant colour) as the image's inline background, unless given `placeholder={false}`
  (`src/components/EmDashImage.astro` `resolveImage`). `./src/components/HeroPicture.astro` scales
  the dimensions itself and passes its own.
- The blurhash placeholder does not show. `Image` writes it as a `background` declaration that
  ends in `cover` after the image's address (`@unpic/placeholder/dist/index.js`
  `blurhashToImageCssString`, version 0.1.2), and a `background` shorthand takes a size only after a position and
  a slash, so the browser drops the declaration: on the development runtime at `8d04198`, Chromium
  computed `background-image: none` for the Homepage's Featured picture, whose `style` held that
  text. A dominant colour alone, written as `background-color`, is valid. So
  `./src/components/HomeHero.astro` shows the Featured picture with `placeholder={false}`.
- The Admin's media library sets a picture's focal point ("Focal point. Use arrow keys to move
  it."). The Admin's image field copies the media item's focal point into the field's value as
  `focalX` and `focalY` when staff pick the picture, or edit it from the field
  (`@emdash-cms/admin/dist/index.js` `mediaItemToImageFieldValue`). A save keeps the value's own
  (`src/media/normalize.ts` `recordToMediaValue`) and never fills one in from the library
  (`mergeProviderData`), so a focal point set after the picture was picked, or a value saved as
  `{ id }`, has none. `Image` writes the value's focal point as the picture's inline
  `object-position` (`src/media/focal-point.ts` `focalPointToObjectPosition`,
  `src/components/EmDashImage.astro` `resolveImage`), so a picture cropped with
  `object-fit: cover` centres on it; without one, CSS's initial `object-position`, `50% 50%`,
  centres the crop. With the blurhash placeholder (above) the focal point is lost too:
  `resolveImage` joins the placeholder's declaration (`@unpic/placeholder/dist/index.js`
  `blurhashToImageCssString`), which has no closing `;`, and
  `object-position: <x>% <y>%;` with a space, and the browser drops the whole run as one invalid
  declaration. On the development runtime at `66e9ad4`, a News saved with `focalX` 0.25 and
  `focalY` 0.75 kept them in the API, and its `<img>` on `/news`, its post and `/` held a `style`
  of the placeholder's `background` followed by `object-position: 25% 75%;` and computed
  `object-position: 50% 50%` (#284 comment 6870867641). So every `Image` a public page crops with
  `object-cover` takes `placeholder={false}` and crops around a focal point:
  `./src/components/ActivityPhotos.astro`, `./src/components/CardPicture.astro`,
  `./src/components/PersonPicture.astro` (a person's
  picture, which the Homepage's Leadership strip and the person cards of the Leadership and
  Personnel pages share; Feature 012 #367, #370; #298 comment 6892189972, decision 1), as
  the Featured picture in `./src/components/HomeHero.astro` does (above), and
  `./tests/node/public-media.test.ts` fails on one that keeps the placeholder. The portrait also
  carries `object-top`, a class, which the inline `object-position` of a focal point overrides.
  EmDash 1.5.0 closes the placeholder's declaration: its `src/components/EmDashImage.astro`
  `resolveImage` adds a `;` to a placeholder style that does not end in one before it joins the
  `object-position` (read from the published `emdash@1.5.0` package on 2026-11-15). So the prop
  can go when the dependency is next upgraded to 1.5.0 or later; the blurhash's `background`
  itself is as before there (`@unpic/placeholder` `^0.1.2`), so it still does not show.
- For a value with a size, `Image` renders Astro's `<Image layout="constrained">`, which marks the
  image `data-astro-image-fit="cover"` (`astro/dist/assets/internal.js`). Astro 7.4.14 adds the CSS
  for that mark only with `image.responsiveStyles`, which defaults to false
  (`astro/dist/core/config/schemas/defaults.js`, `astro/dist/assets/vite-plugin-assets.js`), and
  `./astro.config.mjs` leaves it off. A page's own `object-cover` or `object-contain` class
  therefore decides how the picture fits its box.
- The frontend media-provider loader creates providers with an empty context, and the local provider
  needs a database, so public pages cannot use it (`src/media/provider-loader.ts`,
  `src/media/local-runtime.ts`).
- An upload larger than the `maxUploadSize` option is refused; the default is 50 MiB, 52,428,800
  bytes (`src/api/schemas/media.ts` `DEFAULT_MAX_UPLOAD_SIZE`, `src/astro/routes/api/media.ts`),
  and `./astro.config.mjs` sets no other. A JSON body whose `Content-Length` is over 10 MiB is
  refused with 413 `PAYLOAD_TOO_LARGE` before it is read (`src/api/parse.ts` `MAX_BODY_SIZE`,
  `parseBody`). Songhealth's proxy refuses any body over 51 MiB with its own code,
  `REQUEST_BODY_TOO_LARGE` (`./deploy/caddy/songhealth.caddy`, #458), and any over 64 KiB at the
  addresses open without sign-in (#607). `POST …/auth/invite/complete` and `…/auth/signup/complete`
  parse the body before they check the token, and their credential's `transports` is an array with
  no maximum (`src/api/schemas/auth.ts` `registrationCredential`), for which zod 4.5.4 keeps an issue
  for every wrong member (GHSA-mrhx-c7xc-m3w5).
- An upload whose form gives no usable type takes it from the file name's extension
  (`src/media/mime.ts` `resolveUploadMimeType`).
- An upload of a file the library already holds answers that item with `deduplicated: true`
  (`src/astro/routes/api/media.ts`). The match is the content hash, `sha1:` and the file's SHA-1 in
  hex (`src/utils/hash.ts` `computeContentHash`, which the package's main entry exports:
  `src/index.ts`), and a media list gives it as `contentHash` (`src/database/repositories/media.ts`
  `MediaItem`). `./scripts/migration.ts` finds the used files in the library by it.
- A media item sits in at most one folder. An upload request and a media update take `folderId`
  (`src/api/schemas/media.ts` `mediaUpdateBody`; `src/astro/routes/api/media/folders/index.ts`
  creates a folder). The Admin's Media Library and its media picker open on the main library, the
  items without a folder, with the folders listed; a search covers every folder
  (`@emdash-cms/admin/dist/index.js` `MediaLibrary`'s page and `MediaPickerModal` query
  `folderId: search ? void 0 : folder ?? null`; checked 2026-11-06 for Feature 005). Creating,
  renaming or deleting a folder needs `media:edit_any`, an Editor's
  (`src/astro/routes/api/media/folders/index.ts`, `src/astro/routes/api/media/folders/[id].ts`,
  `@emdash-cms/auth/src/rbac.ts`).

## Edit mode and the toolbar

- In edit mode the query functions tag a Portable Text array with non-enumerable edit metadata,
  and `PortableText` then renders the inline editor instead of HTML (`src/query.ts`
  `tagEditableFields`, `getEditMeta`; `src/components/PortableText.astro`). A copied or filtered
  array loses the tag, so `./src/components/RichText.astro` passes a tagged body unchanged.
- Edit mode is on only for a signed-in user whose role is Author (30) or above, while the toolbar's
  toggle has set the `emdash-edit-mode` cookie; such a user sees the toolbar on public pages
  (`src/astro/middleware/request-context.ts` `isEditor`, `editMode`;
  `src/visual-editing/toolbar.ts`; the role numbers in `@emdash-cms/auth/src/types.ts`), as the
  integration's `toolbar` option defaults to `"server"` and `./astro.config.mjs` does not set it
  (`false` would hide the toolbar; `src/astro/integration/runtime.ts`). The
  toggle reads "Edit mode" in the Thai catalog too (`@emdash-cms/admin/dist/locales/server.js`
  `TOOLBAR_MESSAGES`, `@emdash-cms/admin/dist/locales/th/messages.mjs`). The inline editor renders
  a block type it does not know, such as a body's `gallery`, as "Plugin block: gallery (edit in
  admin)" (`src/components/InlinePortableTextEditor.tsx`, the unknown-block branch and the
  placeholder's `renderHTML`). Staff guidance relies on it (`05` §5.1).
- While a public page with the toolbar stays open, the toolbar renews its visual-action token with
  `POST /_emdash/api/visual-editing/action-token` 240 s after the last renewal, or 30 s after a
  failed one. The route only checks the old token and signs a new one for the same user, so it
  changes nothing, and `./src/lib/admin-change-log.ts` writes no line for it (#151; #164)
  (`src/visual-editing/toolbar.ts` `refreshVisualActionToken`,
  `scheduleVisualActionTokenRefresh`; `src/astro/routes/api/visual-editing/action-token.ts`).

## Request locals and types

- On an anonymous public request, `Astro.locals.emdash` holds only `storage`, `getPublicMediaUrl`
  and the page-contribution hooks. A signed-in request gets every handler. It is undefined when
  runtime init failed (`src/astro/middleware.ts`).
- With the database unreachable a public page that reads nothing from it is served, as
  `./src/pages/500.astro` is, since a failed start of the runtime is not fatal there
  (`src/astro/middleware.ts` "Non-fatal"), and one that reads throws (read on the development runtime and the
  built image, 2027-01-01, #716).
- The PostgreSQL pool waits for a connection without a limit unless `postgres()` is given
  `pool.connectionTimeoutMillis` (`src/db/postgres.ts`, `src/db/adapters.ts`; pg-pool 3.14.0
  `index.js`, pg 8.23.1 `pg/lib/client.js`), so with a database that hangs a page gives no answer, and
  no 500 (#785). That option limits the wait for a connection alone: a query on a connection already
  open has no limit of its own either.
- `emdash/locals` (`locals.d.ts`) types `App.Locals`. `./src/env.d.ts` references it, because the
  generated `emdash-env.d.ts` is not kept.

## Admin input

- A datetime field is a UTC instant. The Admin edits it as `<input type="datetime-local">` in the
  site's `timezone` setting and saves canonical UTC ISO (`@emdash-cms/admin/dist/index.js`
  1.1.0, the region bundled from its src/lib/datetime-local.ts).
- A collection's `select` field holds one of its `validation.options`, plain strings.
  - The Admin's editor lists them in their order, each labelled with its value, the first letter in
    upper case: no separate label and no picture (`src/api/handlers/manifest.ts`, the
    `field.validation?.options` branch; `@emdash-cms/admin/dist/index.js` `FieldRenderer`,
    `case "select"`). The Service editor on the development runtime listed "บทบาทของหน่วยงาน" as
    `Direct`, `Coordinated`, `Related_health_service`, `External_digital` (2026-11-12, #248). A
    Thai value shows as written.
  - The editor's list has no empty choice, so staff cannot clear a chosen value there (same
    `case "select"`). A field that needs a way back therefore has it as one of its options, as
    the Service `icon` field's standard icon is (#248). A block's `select` field has none either
    (below, the blocks field in the Admin).
  - A content save refuses a value outside the options, and takes `null` or no value for a field
    that is not required (`src/schema/zod-generator.ts`, `case "select"` and the `.nullish()` of a
    non-required field). `PUT …/collections/{slug}/fields/{field}` with a `validation` stores it
    as given and changes no stored value (`src/schema/registry.ts` `updateField`), so an entry can
    keep a value its field no longer offers; `./src/lib/drawing-choice.ts` shows the standard
    drawing for one.
- A repeater sub-field is a string, text, url, number, integer, boolean, datetime, select or image.
  A repeater holds no file, no reference and no nested repeater (`src/schema/types.ts`
  `REPEATER_SUB_FIELD_TYPES`).
- A `blocks` field holds an ordered list of typed blocks, at most 100 (`src/schema/types.ts`
  `MAX_BLOCKS_ITEMS`; `src/schema/registry.ts` rejects a `maxItems` outside 1–100). A block type's
  fields can be string, text, url, number, integer, boolean, datetime, select, multiSelect,
  portableText, image, file or repeater, never a reference (`src/schema/block-types.ts`
  `BLOCK_FIELD_TYPES`). A seed can define block types (`src/seed/types.ts` `blockTypes`).
- The Admin edits a blocks field as a list: staff add a block from a picker of the allowed types,
  grouped by category, and reorder blocks by dragging (`@emdash-cms/admin/dist/index.js`
  `BlocksField`). It reads the types from `GET /_emdash/api/schema/block-types` (same file,
  `fetchBlockTypes`). A block's own fields render through the same `FieldRenderer` as a
  collection's fields, so a file field inside a block gets the same picker as a Document's file
  (same file, the `renderField` that `BlocksField` receives).
- `POST /_emdash/api/schema/block-types` creates a block type and `PUT …/block-types/{slug}`
  updates one (`src/astro/routes/api/schema/block-types/index.ts`,
  `src/astro/routes/api/schema/block-types/[slug]/index.ts`). `./scripts/model-update.mjs` calls
  both.
  - The create body takes a slug, a label, a description, an icon, a category and the fields, and
    no source, so a type made through the API is a `user` type, where setup's seed makes `seed`
    ones (`src/api/schemas/schema.ts` `createBlockTypeBody`, `src/schema/block-type-registry.ts`
    `createBlockType`, `applySeedBlockType`). Both routes parse the fields with
    `blockFieldDefinitionSchema` (`src/astro/routes/api/schema/block-types/index.ts` `parseBody`),
    and a version stores them as parsed. EmDash's own zod 4.5.4 gives an object's keys in its
    shape's order (`node_modules/zod/v4/core/schemas.js`, the `allKeys` of `$ZodObject`), so a
    type made through the API returns its fields' keys in that order, not in the order they were
    sent in; a type setup made keeps the seed's order (`validateBlockFields` returns each field
    unchanged).
  - A version's fingerprint hashes each field's slug, type, required flag, default, validation
    and options, but no label (`src/schema/block-type-contract.ts` `fingerprintBlockFields`).
  - The update names the active version's fingerprint as `expectedFingerprint` and answers
    `CONFLICT` once that version has changed. A compatible change rewrites the active version in
    place. A breaking one answers `BLOCK_TYPE_BREAKING_CHANGE` unless the body sets `breaking`:
    a field removed or retyped, a required field added, a field made required, or a constraint
    narrowed, such as a select option removed (`src/schema/block-type-registry.ts`
    `updateBlockType`, `src/schema/block-type-contract.ts` `compareBlockFields`). With
    `breaking`, it adds a version and leaves the current one active. A version becomes current
    through `POST …/block-types/{slug}/versions/{version}/activate`
    (`src/astro/routes/api/schema/block-types/[slug]/versions/[version]/activate.ts`,
    `activateVersion` in the registry).
- A blocks field cannot be required, unique, indexed or searchable, and every type it allows must
  exist when it is created or changed. EmDash stores its validation completed as `allowedTypes`,
  `retiredTypes`, `minItems` and `maxItems`, and a type taken out of `allowedTypes` moves to
  `retiredTypes` (`src/schema/registry.ts` `normalizeBlocksFieldValidation`).
- The Admin's block picker lists a field's allowed types in their `allowedTypes` order, grouped by
  category, each with its label and description; it shows no icon. A new block starts with each
  field's `defaultValue` (`@emdash-cms/admin/dist/index.js` `BlocksField`, `createBlockValue`).
- A file value inside a block is normalised on save like a file field, and an image like an image
  field (`src/emdash-runtime.ts`, the block-field loop beside the repeater one,
  `normalizeMediaValue` and `normalizeImageValue`).
- A block's fields are validated when an entry is created or updated, and when the seed is
  applied, with the same schema as a collection's fields, against the version the block names; a
  field the version does not declare is refused (`src/emdash-runtime.ts` and `src/seed/apply.ts`
  call `normalizeBlocksData`; `src/schema/block-values.ts` `blockSchema`,
  `src/schema/zod-generator.ts` `generateBlockFieldSchema`). So a `url` saved there takes only an
  address that `isSafeHref` passes, and a `select` only one of its version's options. A transfer
  import checks a url inside a block with the looser `isSafeUrlFieldWriteValue` instead, which
  takes `example.com` or `?q=1` (`src/transfer/analyze/values.ts` `checkContentUrlFields`).
  `./src/lib/ita.ts` checks a link's address itself for that reason.
- `POST /_emdash/api/content/{collection}/{id}/duplicate` copies an entry as a draft with " (Copy)"
  after its title and a fresh unique slug. It needs `content:create` and the edit permission on the
  source (`src/astro/routes/api/content/[collection]/[id]/duplicate.ts`,
  `src/database/repositories/content.ts` `duplicate`).
  - It copies every field, a staff-set date such as MOIT's `updated_on` included. It makes the
    slug from the new title with `slugify`, which NFKC-normalizes the text, so "ำ" becomes "ํา",
    and keeps at most 80 grapheme clusters (`src/database/repositories/content.ts`
    `generateUniqueSlug`, `@emdash-cms/admin/dist/slugify.js`).
  - The copy stays in the source's collection. No content route, Admin action or MCP tool moves an
    entry to another collection (`src/astro/routes/api/content/[collection]/[id]/duplicate.ts`
    and its sibling routes; `@emdash-cms/admin/dist/index.js`; `src/mcp/server.ts`; checked
    2026-11-06 for Feature 005).
- The Admin's Portable Text editor saves paragraphs, headings, bullet and numbered lists, quotes,
  code, HTML and iframe blocks, images, galleries, tables and rules. A link is a mark with an
  `href`, and there is no file block (`src/content/converters/prosemirror-to-portable-text.ts`).
- A table is one block: `{ _type: "table", _key, hasHeaderRow?, rows }`, each row
  `{ _type: "tableRow", _key, cells }` and each cell
  `{ _type: "tableCell", _key, content, isHeader? }`
  with `content` a list of spans (`@emdash-cms/admin/dist/portable-text-table.d.ts`
  `PortableTextTableBlock`; the editor's `convertNode` case "table" in
  `src/content/converters/prosemirror-to-portable-text.ts`). `PortableText` shows it through
  EmDash's own component, with no component of the site's: a `div.emdash-table-wrapper` that
  scrolls sideways around a `table.emdash-table`, whose first row is a `thead` of
  `th scope="col"` when `hasHeaderRow` is true and every cell of that row has `isHeader`, and
  each cell's text in a `p` (`src/components/Table.astro`, in `emdashComponents.type` of
  `src/components/index.ts`). The wrapper takes no keyboard focus. The table's least width, 96 px a
  column or the widths staff set, is a `style` attribute, and the rest of its look stands in scoped
  styles outside any cascade layer, its stripes and hover in `--color-bg-subtle` and
  `--color-surface`: a site's rule over it stands outside the layers too, as
  `./src/styles/global.css` "A table in a frame" does (#712). So a plugin that writes a
  table block into a Portable Text field has it on the public page (the e-GP importer's plan
  rows, `./src/lib/egp-announcements.ts`; seen on the development runtime at 375 and 320 px,
  where the table scrolls inside its wrapper and the page does not, #682 comment 8056939010).
- A collection, field or block-type slug matches `^[a-z][a-z0-9_]*$`: no hyphen
  (`src/api/schemas/common.ts` `slugPattern`). An entry's slug keeps its hyphens and is unique
  within its collection (`src/database/repositories/content.ts` `generateUniqueSlug`,
  `SLUG_CONFLICT`).
- A block posted without `_key` and `_version` is accepted when the entry is created: it gets a
  key and the type's current version. An update of a blocks field that already has blocks must
  carry their keys, or set `replaceBlocks` (`src/schema/block-values.ts` `normalizeBlockArray`).
- In the Admin, every block of a blocks field renders expanded. Each block has a header with its
  type's label, its version and its first field's value, and "Collapse block", "Duplicate block"
  and "Delete block" buttons; a collapsed block is expanded again after a reload. A `select` field
  renders as a combobox with the field's options and no empty choice, so a chosen value cannot
  be cleared (`@emdash-cms/admin/dist/index.js`; observed on the development runtime,
  2026-11-02, ITA prototype).
- The content list's row actions include Duplicate, which makes the draft copy that the duplicate
  endpoint makes: a blocks field is copied with its file values
  (`@emdash-cms/admin/dist/index.js`; observed 2026-11-02).
- In the content editor, an entry's slug is the "Slug" input of the sidebar's "URL & language"
  section (`@emdash-cms/admin/dist/index.js`).
- The editor's Preview opens the signed preview URL, built from the collection's URL pattern, in a
  new tab (`@emdash-cms/admin/dist/index.js` `handlePreview`,
  `src/astro/routes/api/content/[collection]/[id]/preview-url.ts`).
- The editor's taxonomy panel lets an Editor or an Administrator create a term where they pick one:
  it takes `canManageTaxonomies` from a role of Editor or above and hands it to the picker as
  `canCreate`, so an Author or a Contributor only picks an existing term
  (`@emdash-cms/admin/dist/index.js` `TaxonomySidebar`, `TaxonomySection`). The term route needs
  `taxonomies:manage`, an Editor's (`src/astro/routes/api/taxonomies/[name]/terms/index.ts`,
  `@emdash-cms/auth/src/rbac.ts`). The Admin has no action that merges terms (read for #185).
- The count beside each term on a taxonomy's page holds only published entries outside the trash
  (`src/taxonomies/term-counts.ts`, `src/api/handlers/taxonomies.ts` `handleTermList`), so a term at
  0 can still sit on a draft. Deleting a term removes it from the entries of any status that carry
  it, and a term with children cannot be deleted (`src/api/handlers/taxonomies.ts`
  `handleTermDelete`, `src/database/repositories/taxonomy.ts` `delete`).
- The content editor renders a collection's `number` field as a `number` setting renders (under
  "Plugins and plugin settings"): `<input type="number">` with the
  `min` and `max` of its `validation` and no `step`, inside the editor's `<form onSubmit>` without
  `noValidate` (`@emdash-cms/admin/dist/index.js` `FieldRenderer`, the `number` case); only a
  repeater's number sub-field gets `step: "any"`. HTML's default step is 1 from `min`, so a stored
  decimal is a step mismatch when the editor opens, and the Save button sends nothing whichever
  field was edited: seen on the development runtime, "The two nearest valid values are 18 and 19",
  while the autosave still sent its `PUT` 2 seconds after the change (#546 comment 7694136543). A
  Health Service's coordinates are therefore one `string` field, พิกัด, parsed when read
  (`./src/lib/map-link.ts` `coordinatesFrom`).
- The content editor renders a collection's `boolean` field as a switch with the field's label
  and nothing else (`@emdash-cms/admin/dist/index.js` `FieldRenderer`, the `boolean` case), and a
  field has no description or help text of its own (`src/schema/types.ts` `Field`). A plugin can
  ship a field component of its own (`src/astro/integration/virtual-modules.ts`
  `generateAdminRegistryModule`), which Songhealth does not: the Announcement's Hidden switch
  carries its help text in its label, in brackets (`./seed/seed.json`; #683 comment 8061591774,
  answer 1). The editor saves by itself 2 seconds after a change (`AUTOSAVE_DELAY` in the same
  file), so a turn of the switch is a save without a press of Save
  (`./tests/browser/cms-egp-announcements.spec.ts`). The switch's accessible name is its label
  alone: it gains no "(optional)", unlike the fields below (the same suite reads it by its exact
  name).
- An entry's `_rev` is its `version` and `updated_at` (`src/api/rev.ts` `encodeRev`), and a save
  that sends another is refused with 409 (`validateRev`). A plugin's content action in a hook
  after a save changes both, so the editor left open holds the entry as it was before: after the
  e-GP importer unpublished an entry whose Hidden switch was turned on, the open editor still
  shows "Visitors still see the published version", and its next save, the switch turned again
  too, is refused under the banner "This entry changed somewhere else after you opened it."
  (`@emdash-cms/admin/dist/index.js`, message id `zQsEi8`, with the button "Save anyway" beside
  it, which saves what the editor holds over the newer entry: `savesOverConflict` in the same
  file). The editor opened again reads the entry as it is
  (`./tests/browser/cms-egp-announcements.spec.ts`, the edit form's case).
- The content API answers a boolean field from its column as 0 or 1, and from a draft revision
  as the value that was saved, `true` or 1 (`./tests/browser/cms-personnel.spec.ts`); the public
  query functions hydrate it ("Public reads"). A plugin's `content.getVersioned` reads through
  the same handler, so the e-GP importer takes both for a tick that is on
  (`./src/lib/egp-importer-writes.ts` `isTicked`).
- The content editor's label adds "(optional)" to each field that is not `required`, with no space:
  พิกัด's accessible name is "พิกัด(optional)" (`@cloudflare/kumo` 2.6.0
  `@cloudflare/kumo/dist/chunks/label-himqjkdhh0hgfdsa.js` line 33; #546 comment 7694972798). A test finds such a
  field by `getByLabel(/^พิกัด(\(optional\))?$/)` (`./tests/browser/cms-facilities.spec.ts`
  `fieldLabel`); `getByLabel("พิกัด", { exact: true })` finds none. A plugin's settings form has no
  such suffix (`./tests/browser/cms-office-contact.spec.ts`).
- The editor's publish button opens a confirmation before it sends anything
  (`@emdash-cms/admin/dist/index.js` `PublishActions`): an entry with a draft shows "Publish
  changes" and the dialog "Publish changes?" ("Visitors will see these changes immediately."); one
  without shows "Publish now" and "Publish now?". The dialog's own button of the same name
  publishes: on the development runtime it sent the draft's `PUT …/content/{collection}/{id}`, then
  `POST …/publish`, both 200 (#546 retro; the four demo Health Services' พิกัด).

## Admin sidebar

- A collection's sidebar entry has a folder (`group`), a position (`sortOrder`) and an icon
  (`icon`, a Phosphor name such as `chart-bar`), and `hidden` leaves the entry out
  (`src/schema/types.ts` `Collection`, `src/seed/types.ts` `SeedCollection`). The manifest lists
  collections by position, then by slug, so without positions the sidebar follows the English
  slugs (`src/schema/registry.ts` `collectionOrder`, `listCollectionsWithFields`;
  `src/api/handlers/manifest.ts`). The Dashboard's quick actions follow the manifest's order
  (`@emdash-cms/admin/dist/index.js` `visibleCollectionEntries`), and its collection list stays in
  slug order (`src/api/handlers/dashboard.ts`).
- The sidebar puts the collections that share a folder into one collapsible entry, where the first
  of them stands, with the first icon one of them declares (`@emdash-cms/admin/dist/index.js`
  `groupNavItems`). A taxonomy joins a folder, after its collections, only when every collection it
  belongs to is in that folder; otherwise it stands under "Manage", before Bylines (same file,
  `taxonomyGroup`, `SidebarNav`). A folder that has no stored choice opens while it holds the open
  page; a click stores the choice per folder label in the browser's `localStorage` key
  `emdash-sidebar-folders` (same file, `useFolderState`). The icon-only sidebar shows a folder as
  one link to its open member, else its first (same file, `NavFolderMenu`).
- A folder lists its members as sub-items without icons (same file, `NavFolderMenu`
  `MenuSubButton`). A collection's declared icon shows on its own sidebar entry, as its folder's
  icon, in the command palette's navigation (same file, `buildNavItems`) and in the Calendar (same
  file, `CalendarCollectionIcon`).
- Taxonomies and the "Manage" items need Editor, Redirects and the "Admin" section need
  Administrator, and Calendar needs Contributor (same file, `SidebarNav` `minRole`). EmDash
  renders Comments, Menus, Widgets, Sections and Bylines for every Editor, with no setting to hide
  them.
- The sidebar takes the role from `GET /_emdash/api/auth/me` in the browser (same file,
  `SidebarNav` `useCurrentUser`, `fetchCurrentUser`), and filters a manifest that is the same for
  every user: the manifest route reads no user (`src/astro/routes/api/manifest.ts`).
  `./scripts/capture-admin.ts` shows an Editor's or an Author's sidebar that way.
- A plugin's `admin.pages` each have a link in the sidebar, for every role: the items are built
  without a `minRole` (same file, `SidebarNav` `pluginItems`), and the plugin's definition has no
  place for one (`src/plugins/types.ts` `PluginAdminPage`). Who may use the page is the
  permission of the route it calls ("Plugins and plugin settings").
- The Admin's content-type editor sets a collection's folder, icon, hidden flag and Dashboard quick
  action in its "การนำทาง" (Navigation) section (same file, `ContentTypeEditor`). Its content-type
  list reorders the collections by drag: `POST /_emdash/api/schema/collections/reorder` gives the
  listed collections the positions 0, 1, 2… and clears the others', and needs `schema:manage`, an
  Administrator's (same file, `ContentTypeList`, `reorderCollections`;
  `src/astro/routes/api/schema/collections/reorder.ts`, `src/schema/registry.ts`
  `reorderCollections`; `@emdash-cms/auth/src/rbac.ts`).
  `PUT /_emdash/api/schema/collections/{slug}` sets each one: `null` clears a folder or a
  position, and an empty string clears an icon (`src/api/schemas/schema.ts`
  `updateCollectionBody`, `src/schema/registry.ts` `updateCollection`).
  `./scripts/model-update.mjs` sets the folder, the position and the icon to the seed's, and
  leaves the hidden flag and the quick action as they are.
- The core migrations create the taxonomies `category` ("Categories") and `tag` ("Tags") for a
  `posts` collection (`src/database/migrations/006_taxonomy_defs.ts`), and the WordPress importer
  imports a WXR file's categories and tags into them (`src/import/wxr-taxonomies.ts`). Songhealth
  has no `posts`, and `./scripts/model-update.mjs` deletes both (#175); while they exist, they
  stand under "Manage".

## Head, settings, sitemap

- `EmDashHead` emits the description, canonical, OG and Twitter tags, the default OG image and the
  favicon. It lays the entry's SEO panel over what the page passes, and the `<title>` stays the
  page's own (`src/components/EmDashHead.astro`, `src/page/seo-contributions.ts`). `getSeoMeta`
  falls back to `data.excerpt` (`src/seo/index.ts`). No head or SEO code reads the site tagline
  (nothing under `src/page/`, `src/seo/` or `src/components/`), so a page's description is only
  what the page or the entry's SEO panel gives.
- Site settings accept a fixed key set (`src/api/schemas/settings.ts`). Their `seo` object is
  patched key by key, and `null` removes a key (`src/settings/index.ts`). Plugin `settingsSchema`
  fields are string, number, boolean, select, secret, url or email (`src/plugins/types.ts`).
- The sitemap lists routable collections with SEO enabled (`src/api/handlers/seo.ts`). Its
  addresses start from the settings' `url`, else the configured origin (the integration's `siteUrl`,
  then `EMDASH_SITE_URL` or `SITE_URL`), else the request's own (`src/astro/routes/sitemap.xml.ts`,
  `src/api/public-url.ts` `getPublicOrigin`). `./src/lib/site-identity.ts` follows the settings,
  `EMDASH_SITE_URL`, then the request, which agrees while neither `siteUrl` nor `SITE_URL` is set.
- EmDash builds and renders no breadcrumb. `createPublicPageContext` takes an optional
  `breadcrumbs` trail (`{ name, url }` items, root first), which plugins' page hooks receive, so an
  SEO plugin can emit a `BreadcrumbList` from it: `[]` means the page has none, and an omitted
  field lets the plugin derive its own. Nothing in core reads it (`src/page/context.ts`,
  `src/plugins/types.ts` `PublicPageContext`).

## Menus

- A menu has a name and a label, and no description (`src/api/schemas/menus.ts` `createMenuBody`,
  `src/menus/types.ts` `MenuRow`). The Admin's Menus screen lists each menu's label, name and item
  count (`@emdash-cms/admin/dist/index.js` `MenuCard`).
- Menu items carry `referenceCollection` and `referenceId`. `getMenu(name)` returns a menu's items
  as a tree, each with its label, URL, target, titleAttr and `children`, and checks no
  publication: a content item keeps its URL while its entry is a draft or in the trash, and only a
  permanently deleted entry drops it (`src/menus/index.ts` `resolveContentReferences`,
  `resolveMenuItem`).
- A content item's URL is its collection's `urlPattern` with the slug encoded by
  `encodeURIComponent` (`src/i18n/resolve.ts` `interpolateUrlPattern`).
- `resolveEmDashPath(path)` matches a path against each collection's `urlPattern` and reads the
  slug it captures with `getEmDashEntry`, unchanged, so it finds only a published entry, and an
  encoded slug must be decoded first, as `decodeSlug` does (`src/query.ts`,
  `src/utils/slugify.ts`). It answers `null` alike for a path no pattern matches, such as a page of
  the site, and for one whose entry is not published, and it ignores that read's `error`, so a
  failed read resolves to nothing. `./src/lib/homepage-curation.ts` maps the Homepage menus' items
  through it, and `./src/lib/homepage-menus.ts` lists the site's own pages beside it.
- The Admin menu editor adds content through a picker that browses every collection, one entry at
  a time, and saves the entry as a `collection` item (`page` for `pages`) with the entry's id
  (`@emdash-cms/admin/dist/index.js` `ContentPickerModal`, `handleAddContent`).
- The REST API lists and creates menus at `/_emdash/api/menus`, reads, relabels and deletes one at
  `/_emdash/api/menus/{name}` (`PUT` changes only the label), adds an item with `POST` to
  `/_emdash/api/menus/{name}/items`, and changes or deletes one at
  `/_emdash/api/menus/{name}/items/{id}` (`src/astro/routes/api/menus/index.ts`,
  `src/astro/routes/api/menus/[name].ts`, `src/astro/routes/api/menus/[name]/items.ts`,
  `src/astro/routes/api/menus/[name]/items/[id].ts`).
  A token reads them with `content:read` and writes with `menus:manage`, which `content:write`
  grants (`src/astro/middleware/auth.ts`, `@emdash-cms/auth/src/tokens.ts`). A second menu of the
  same name answers `CONFLICT` (`src/api/handlers/menus.ts` `handleMenuCreate`). Only the MCP
  server replaces a menu's items at once (`src/mcp/server.ts`, `handleMenuSetItems`), so a test
  that sets a menu deletes and recreates its items, which get new ids
  (`./tests/browser/cms.helpers.ts` `showHomepageMenus`).
- On PostgreSQL, deleting a menu item deletes its children. `DELETE …/items/{id}` deletes the one
  row (`src/database/repositories/menu.ts` `deleteItem`), and `parent_id` references the parent
  item `ON DELETE CASCADE` (`src/database/migrations/005_menus.ts`). Only the SQLite rebuild drops
  that key (`src/database/migrations/036_i18n_menus_and_taxonomies.ts`).
- Applying the seed recreates the items of every menu it declares: an existing menu loses its
  items (`src/seed/apply.ts`, the menus step). `setup/dev-bypass` applies the seed on every call
  (`src/astro/routes/api/setup/dev-bypass.ts`), while `POST /_emdash/api/setup` refuses once setup
  is complete (`src/astro/routes/api/setup/index.ts`).

## Plugins and plugin settings

- A native plugin is a `plugins: []` entry of the `emdash()` integration with an `entrypoint` that
  exports `createPlugin()`, which returns `definePlugin({ id, version, admin })`
  (`src/astro/integration/runtime.ts` `PluginDescriptor`, `src/astro/integration/virtual-modules.ts`
  `generatePluginsModule`, `src/plugins/define-plugin.ts`). The id is lowercase letters, digits and
  dashes. A configured plugin with no stored state counts as active (`src/api/handlers/plugins.ts`
  `buildPluginInfo`). `./src/plugins/office-contact.ts` is one.
- The Admin generates a settings form from `admin.settingsSchema` at
  `/_emdash/admin/plugins-manager/{id}/settings`, and saves an emptied field as `null`
  (`@emdash-cms/admin/dist/index.js`, `PluginSettings`). `PUT` with `null` deletes the stored value
  (`src/api/handlers/plugin-settings.ts`). A `url` field is checked only with `URL.canParse`, so
  any scheme passes, and an `email` field only for an "@".
- A `boolean` setting renders as a switch with its label and its description, on only for a
  value that is `true`, and the form sends `true` or `false` as it stands
  (`@emdash-cms/admin/dist/index.js` `SettingFieldInput`, `PluginSettings` `handleSubmit`). The
  settings API answers the schema's `default` for a key with nothing stored
  (`src/api/handlers/plugin-settings.ts` `buildSettingsResponse`), but a plugin's own
  `ctx.settings.get(key)` and `getPluginSettings(id)` give stored values alone, with no default
  (`src/plugins/settings.ts` `createSettingsAccess`; `src/settings/index.ts`). So a switch that
  must read on before its first save is one the plugin reads as on unless `false` is stored: the
  e-GP importer's pause switch (`./src/lib/egp-run.ts` `isPausedBy`; #685). The API refuses a
  `PUT` for a plugin with no `settingsSchema`, `400 VALIDATION_ERROR` (seen on the development
  runtime, #685), and both verbs ask for `plugins:manage`, so an Editor, an Author and a
  Contributor get `403 FORBIDDEN`.
- A save of the settings form calls no code of the plugin: the handler has no hook
  (`src/api/handlers/plugin-settings.ts` `handlePluginSettingsUpdate`). `plugin:install` runs
  only at an installation from the marketplace or a registry, and `plugin:activate` only at an
  update of an active plugin and when an Administrator enables one
  (`src/emdash-runtime.ts` `runPluginInstallLifecycle`, `runPluginActivateLifecycle`,
  `setPluginStatus`; their callers are the routes under
  `src/astro/routes/api/admin/plugins/` and `src/plugins/lifecycle.ts`), never when the
  application starts. A configured plugin therefore has no moment of its own at
  a start or a settings change: the e-GP importer asks for its weekly task when its Admin page
  is read, and reads its pause switch at each call (`./src/lib/egp-run.ts` `readImporter`,
  `advanceRun`; #685 comment 8079100629).
- A `number` setting renders as `<input type="number">` with the field's `min` and `max` and no
  `step`, inside `<form id="plugin-settings-form" onSubmit>` without `noValidate`
  (`@emdash-cms/admin/dist/index.js`, `SettingFieldInput`, `PluginSettings`). HTML's default step
  is 1 from `min`, so the browser refuses any decimal before a request is sent; seen on the
  development runtime, "The two nearest valid values are 18 and 19", and `@emdash-cms/admin` 1.7.1
  renders it the same (#510 comment 7690529671). Office Contact's coordinates are therefore one
  `string` setting parsed when read (`./src/lib/map-link.ts` `coordinatesFrom`, which Health
  Services share since #546; the content editor's number field, under "Admin input", has the same
  gap).
- The form saves every field of the schema in one `PUT`, an emptied one as `null`, except a
  `secret` field, sent only when it was changed or cleared (`PluginSettings` `handleSubmit`). `GET` answers only the schema's keys, and `PUT` refuses a key
  the schema does not declare ("Unknown setting", checked before anything is written), while
  `getPluginSettings(id)` returns every stored key under `plugin:{id}:settings:`, a key the schema
  no longer declares included (`src/api/handlers/plugin-settings.ts` `buildSettingsResponse`,
  `handlePluginSettingsUpdate`; `src/settings/index.ts` `getPluginSettingsWithDb`).
- `GET` and `PUT /_emdash/api/admin/plugins/{id}/settings` need `plugins:manage`, which only the
  Administrator role holds; an Editor has `plugins:read`, enough for `GET /_emdash/api/admin/plugins`
  (`src/astro/routes/api/admin/plugins/[id]/settings.ts`, `@emdash-cms/auth/src/rbac.ts`). A token
  also needs the `admin` scope for any `/_emdash/api/admin` route (`src/astro/middleware/auth.ts`).
- `getPluginSettings(id)` returns the stored values only, without the schema's defaults
  (`src/settings/index.ts`).
- EmDash's content import has three sources, all WordPress's: a WXR file, WordPress's REST API
  and its own WordPress plugin (`src/import/index.ts`, `src/import/sources/`). Its other import,
  the site transfer, brings a whole exported EmDash site into an empty one (`src/transfer/`,
  `transfer:import` in `@emdash-cms/auth/src/rbac.ts`). Neither reads an RSS feed or another
  outside source, so Songhealth's e-GP importer is a plugin (`./src/plugins/egp-importer.ts`;
  #681).
- A plugin's `routes` answer at `/_emdash/api/plugins/{plugin id}/{route name}`
  (`src/astro/routes/api/plugins/[pluginId]/[...path].ts`). A route without `public: true` is
  private: a visitor is answered 401 `UNAUTHORIZED`, and a user without the route's `permission`
  403 `FORBIDDEN`. A route that names no permission asks for `plugins:manage`, the
  Administrator's alone; a token also needs the `admin` scope, and a session's request the
  `X-EmDash-Request: 1` header (`src/plugins/http-route-dispatch.ts`
  `authorizePrivatePluginRouteRequest`, `src/api/authorize.ts` `requirePerm`,
  `@emdash-cms/auth/src/rbac.ts`). A method outside the route's `methods` is answered 405, after
  the permission check (`dispatchPluginApiRequest`). An unknown route or plugin is answered 404
  `NOT_FOUND`, "Plugin route not found", before that function's permission check; the
  middleware runs earlier still, and answers a token that is invalid 401 `INVALID_TOKEN`
  (`src/astro/middleware/auth.ts` `handlePluginRouteAuth`).
- A route without a `request` declaration takes the JSON body of a POST, PUT or PATCH as
  `ctx.input`, and `undefined` when the body is not JSON (`src/plugins/routes.ts`
  `parseRouteInput`). What the handler returns is the response's `data`. A `PluginRouteError` it
  throws gives the response its code, message and status, such as `PluginRouteError.badRequest`'s
  400 `BAD_REQUEST`; any other error is logged and answered without its message
  (`src/plugins/route-error.ts`, `src/plugins/routes.ts`, `src/plugins/http-route-dispatch.ts`).
- A plugin's context holds only what its capabilities name (`src/plugins/context.ts`):
  `content:write` gives `content.create`, `update` and `delete`; `content:publish` adds
  `getVersioned`, `publish`, `unpublish`, `schedule` and `unschedule`; `content:restore` adds
  `getTrashedVersioned` and `restore`; `taxonomies:write` gives `createTerm`, `addEntryTerms` and
  `removeEntryTerms` beside the reads. `content:write`, `content:publish` and `taxonomies:write`
  each bring their read, and `content:restore` brings none (`src/plugins/types.ts`
  `PLUGIN_CAPABILITY_IMPLICATIONS`). `storage` declares the plugin's own collections, each with `get`,
  `put` and `delete` by id (`src/plugins/types.ts` `StorageCollection`). A collection also
  answers `query({ where, orderBy, limit, cursor })` with
  `{ items: [{ id, data }], cursor?, hasMore }`,
  50 documents a page unless `limit` says otherwise and 100 at most, and only by
  fields its declaration lists in `indexes`: a field that is not there is refused
  (`src/database/repositories/plugin-storage.ts` `query`, which calls `validateWhereClause` of
  `src/plugins/storage-query.ts`; `src/plugins/types.ts` `QueryOptions`). Without `orderBy` the
  documents come in the order they were first kept, `created_at` then `id`, and a `put` over a
  document that is there leaves its `created_at` (the same `query`, and `put`'s `doUpdateSet`).
  EmDash makes the declared indexes once in a process's life, from its scheduler's tick and
  not from a request, and logs one it cannot make, without stopping (`src/emdash-runtime.ts`
  `syncPluginStorageIndexesOnce`, which calls `syncDeclaredStorageIndexes` of
  `src/plugins/storage-indexes.ts`). `query` checks a field against the declaration, not
  against the database's indexes, so it answers before they are made. The e-GP importer keeps
  each notice with its address and asks for the notices of one address by it
  (`./src/lib/egp-importer-writes.ts` `importNotices`, `noticesOf`).
- A plugin restores an entry in the trash with `content.restore(collection, id, { _rev })`,
  the `_rev` being the one `content.getTrashedVersioned` answered with
  (`src/plugins/context.ts`; `src/emdash-runtime.ts` `pluginRestore`, which goes through the
  content API's `handleContentRestore` in `src/api/handlers/content.ts`). The entry comes back
  as the content API's restore leaves it, a draft at its own slug ("Native API for tests"), so
  the importer publishes it after. An entry deleted for good answers neither
  `getVersioned` nor `getTrashedVersioned`, and its slug is free again: the importer makes a
  new entry there (`./tests/browser/cms-egp-announcements.spec.ts`).
- A plugin's `content.create` cannot name the slug: its callback passes on the data, the SEO
  panel, the locale and the translation alone (`src/emdash-runtime.ts` `contentCreate`), and
  EmDash makes the slug from the title, adding `-1`, `-2` and so on while an entry of the
  collection holds it, one in the trash included (`src/api/handlers/content.ts`,
  `src/database/repositories/content.ts` `generateUniqueSlug`). The slug is cut at 80 characters
  (`@emdash-cms/admin/dist/slugify.js` `slugify`), so the importer takes a project's or a plan's number of 30
  characters at most. `slugify` also writes the slug in lowercase, so a plan's number that
  opens with a letter has it in lowercase in its address. The e-GP importer therefore
  creates an entry with its address as the title and gives it the real title in the update that
  follows (`./src/lib/egp-importer-writes.ts` `writeAnnouncement`; shown on the development
  runtime by #680's prototype).
- `content.get` finds an entry by its id alone (`src/plugins/content-access.ts`, `findById`),
  while `content.getVersioned` and `content.getTrashedVersioned` take an id or a slug: they read
  through the content API's own handlers (`src/emdash-runtime.ts` `pluginGetVersioned`,
  `pluginGetTrashedVersioned`; `src/api/handlers/content.ts`, `findByIdOrSlug`).
  `getTrashedVersioned` answers only for an entry in the trash.
- A plugin's `content.update` of a published entry in a collection with revisions writes a draft
  revision and leaves the live one, as the Admin's save does (`src/plugins/context.ts`
  `createContentAccessWithWrite`, `src/database/repositories/content.ts` `updateDraftAware`);
  `content.publish(collection, id, { _rev })` makes it live, and takes no publication date.
  `content.delete` moves the entry to the trash (`src/database/repositories/content.ts`
  `delete`). `taxonomies.addEntryTerms` adds to the entry's terms and replaces none
  (`src/plugins/context.ts` `createTaxonomyAccessWithWrite`).
- A plugin cannot write an entry's references, such as an Announcement's related Documents. A
  reference field bound to a relation has no column of its own (`src/loader.ts`
  `findStoragelessQueryKey`), so `content.update`, which writes data columns, does not reach
  it. Its writers are `writeReferenceSelection`, `applyStagedReferences` and
  `recordPublishedReferences`, called from `src/api/handlers/content.ts`,
  `src/api/handlers/relations.ts`, `src/api/handlers/staged-references.ts` and
  `src/api/handlers/revision.ts` alone (`grep -rn` of the three names over `src/`),
  and a plugin's content access has no method for them (`src/plugins/types.ts` `ContentAccess`).
  So the e-GP importer clears an open and a close date and leaves a Document staff attached
  (#681 comment 8052723849).
- A plugin's `hooks` name a handler for each event, alone or as `{ handler, timeout }`; a hook
  has 5 seconds unless its `timeout` says otherwise (`src/plugins/types.ts` `HookConfig`,
  `src/plugins/define-plugin.ts`); the limit ends the wait for the handler and reports an error,
  and does not stop the handler (`src/plugins/hooks.ts` `executeWithTimeout`). `content:afterSave` and `content:afterPublish` each need
  `content:read` (`src/plugins/hooks.ts` `HOOK_REQUIRED_CAPABILITY`), which `content:write` and
  `content:publish` bring: `definePlugin` keeps the capabilities with the ones they imply
  (`src/plugins/define-plugin.ts`, `normalizePluginCapabilities` of `src/plugins/types.ts`). A
  hook without its capability is left out with a warning in the log.
  - A save, a create's and an update's, the Admin's own save 2 seconds after a change among
    them, starts `content:afterSave` once its answer is built, and the answer does not wait for
    the hook: on Node the hook is started and left to run, its error logged (`src/after.ts`;
    `src/astro/integration/virtual-modules.ts` `generateWaitUntilModule` gives the Node adapter
    no `waitUntil`). Its `event.content` is the whole
    item, `{ id, slug, status, data, … }`, with `data` the draft just saved, and
    `event.collection` names the collection (`src/emdash-runtime.ts` `runAfterSaveHooks`,
    `contentItemToRecord`, `hydrateDraftData`; `src/plugins/types.ts` `ContentHookEvent`).
  - `content:afterPublish` is started the same way by a publication, a person's, a scheduled
    one and a plugin's (`src/emdash-runtime.ts` `runDeferredContentHook`; the scheduled sweep publishes
    through the runtime's own `handleContentPublish`, `src/scheduled-publish.ts`).
  - A plugin's own `content.update` runs no hook, and its `content.create` leaves out the
    plugin's own `content:afterSave` (`src/plugins/context.ts` `createContentAccessWithWrite`;
    `src/emdash-runtime.ts`, `excludeAfterSavePluginId`).
  - A plugin's publish, unpublish, schedule, unschedule or restore of an entry is refused
    with `CONTENT_ACTION_REENTRANT` while another of them on that entry is running, or while the
    hooks after one that a plugin made are running: the guard is the collection and the entry,
    whichever plugin asks (`src/emdash-runtime.ts` `runPluginContentAction`,
    `pluginContentActionKey`, `runDeferredContentHook`). A plugin's `content.update` and
    `content.create` are not behind it (`src/plugins/context.ts`), and after a person's or the
    scheduler's action there is no such guard. The hook after the e-GP importer's own
    publication therefore asks for no content action: the entry is on the site with its tick
    off, which is left as it is (`./src/lib/egp-announcements.ts` `hiddenStep`).
  - A hook that throws is logged and not run again (`src/emdash-runtime.ts`
    `runAfterSaveHooks`, `runDeferredContentHook`). The e-GP importer's record of an entry says
    Hidden from before the entry is taken off until after it is published again, so the next
    save or import asks a step that failed again, and the next publication a take-off
    (`./src/lib/egp-importer-writes.ts` `writeAnnouncement`, `followHiddenTick`;
    `./tests/node/egp-importer-writes.test.ts` fails each call of the two in turn). The mark
    itself is not asked again by a save with the tick off: an entry staff unpublished and then
    ticked, whose step failed before it wrote the mark, stays a draft when the tick is turned
    off next, until the next import of its notice (#721 comment 8069133214).
  - A plugin's `content.publish` and `content.unpublish` are refused with `CONFLICT`,
    "Revision precondition did not match", when the `_rev` they are given is no longer the
    entry's, and the plugin's call throws an error with that message (`src/emdash-runtime.ts`
    `checkContentPolicy`, `pluginVersionedResult`); `content.restore` is refused with the same
    code and another message, "Content changed while the operation was in progress"
    (`src/api/handlers/content.ts` `handleContentRestore`, `src/database/repositories/content.ts`
    `assertRevisionPrecondition`, `src/database/repositories/types.ts`
    `ContentMutationConflictError`). Every save changes an entry's `_rev`, a save of a published
    entry's draft too, which adds one to its `version`: a save through the Admin
    (`src/emdash-runtime.ts` `handleContentUpdate`, `src/database/repositories/content.ts`
    `replaceDraftRevision`) and a plugin's `content.update` (`src/plugins/context.ts`,
    `src/database/repositories/content.ts` `updateDraftAware`,
    `replaceDraftRevisionForUpdate`). So a save by staff that lands between the e-GP importer's
    read of an entry and its publication or its unpublish of it stops that call. A
    save that lands after the publication is not stopped by anything, so the importer, once it
    has published an entry that was Hidden and cleared its record's mark, reads the entry
    again and marks the record again when the tick is on (`./src/lib/egp-importer-writes.ts`
    `clearHiddenMark`; #721).
- A plugin's Admin page without a React entry of its own is drawn from blocks: the Admin POSTs
  `{ type: "page_load", page }`, or `{ type: "form_submit", action_id, values, page }`, to the
  plugin's route named `admin`, and shows the `{ blocks, toast? }` it answers, the toast for 4
  seconds (`@emdash-cms/admin/dist/index.js` `SandboxedPluginPage`;
  `@emdash-cms/blocks/dist/index.js`). A refused role sees a box titled "Plugin Error" with
  "Plugin responded with 403:" and the answer's JSON. A `fields` block cuts a long value
  to one line, so a sentence goes in a `banner` or a `section`. A date input's label is not tied
  to its input. The e-GP importer's page is one (`./src/lib/egp-importer-page.ts`; #684).
- A plugin's `ctx.http.fetch` asks `cloudflare-dns.com` for the host's address, twice, before
  each request and each redirect (`src/plugins/context.ts` `createHttpAccess`,
  `validatePluginHttpTarget`; `src/security/ssrf.ts` `resolveAndValidateExternalUrl`,
  `cloudflareDohResolver`), and the package exports nothing that replaces the resolver. The
  e-GP importer, which may reach one host alone, uses Node's `fetch`
  (`./src/lib/egp-source.ts` `askEgp`; #684 comment 8071312175).
- A plugin's `ctx.cron.schedule(name, { schedule })` keeps a task in the database, its
  expression read in UTC, and gives the one of that name, when it is there, the new expression
  and next time; one that is running keeps its lock (`src/plugins/cron.ts`
  `CronAccessImpl`). The scheduler wakes within a minute of the end of its last wake, claims the due tasks and calls the plugin's `cron` hook (`CronExecutor` `tick`,
  `src/plugins/scheduler/node.ts`). The next time is counted from when the call began, so a call
  of 40 seconds is followed by the next at the minute. The scheduled publishing sweep runs
  beside the calls, and the scheduler's own next wake comes only once both end, so a call that lasts delays the
  next sweep; a `schedule` or a `cancel` meanwhile sets a wake of its own (`reschedule`). A task whose application stopped during its call is taken up again after 10 minutes
  (`recoverStaleLocks`, `STALE_LOCK_MINUTES`).
- The `cron` hook's event is `{ name, data?, scheduledAt }`, one hook for every task of the
  plugin, and `ctx.cron.list()` gives the plugin's enabled tasks as
  `{ name, schedule, nextRunAt, lastRunAt }` (`src/plugins/types.ts` `CronEvent`,
  `CronTaskInfo`; `src/plugins/cron.ts` `CronAccessImpl`). A task whose time passed while the
  application was down is claimed at the first wake after its return, `next_run_at <= now`,
  and its next time is counted from that call (`CronExecutor` `tick`). Since `schedule` gives a
  task that is there its next time anew, a call of it for a task that is due and not yet
  claimed passes that time over: the e-GP importer asks only for a task `list()` does not hold
  at its times (`./src/lib/egp-run.ts` `keepScheduled`; #685).
- EmDash prunes an entry to its 50 newest revisions, from a queue it takes 10 entries from at
  each sweep (`src/cleanup.ts` `REVISION_KEEP_COUNT`, `REVISION_PRUNE_BATCH_SIZE`,
  `pruneQueuedRevisions`), so the count holds only some time after many entries were rewritten,
  and an importer that rewrites its entries each week does not grow
  their history without end (#685 comment 8079100629, answer 3, item 6).
- `ctx.kv.getVersioned(key)` gives a value with its revision, and
  `ctx.kv.compareAndSet(key, revision, value)` writes only while that is still the revision,
  `null` for a key that is not there yet (`src/plugins/types.ts` `KVAccess`, `src/plugins/context.ts`). The e-GP importer
  saves a run's position with it, so of two calls that overlap the later save changes nothing
  (`./src/lib/egp-run.ts` `advanceRun`).
- A plugin's setting is the `options` row `plugin:<plugin id>:settings:<key>`, and a value of its
  key-value store the row `plugin:<plugin id>:<key>`, each as JSON text (`src/plugins/settings.ts`
  `createSettingsAccess`, `src/plugins/context.ts` `createKVAccess`,
  `src/database/repositories/options.ts` `set`, `compareAndSet`). The host's watch reads the e-GP
  importer's switch and run there (`./scripts/watch/plan.ts` `EGP_QUERY`, #686), so an EmDash that
  moves them needs that query changed: with no row, the watch reads an importer never switched on.
- A read through the API tells an entry's unpublished change in one place only. The list
  `GET …/content/{collection}` and the trash's list hold the published fields alone, and the trash's
  names no draft revision (`src/emdash-runtime.ts` `handleContentList`,
  `src/api/handlers/content.ts` `handleContentListTrashed`). `GET …/content/{collection}/{id}`
  answers the change over them, with the published ones as `liveData`; where the draft revision is
  gone or cannot be read, it answers the published fields with no sign but the missing `liveData`
  (`src/emdash-runtime.ts` `hydrateDraftData`). `GET …/content/{collection}/{id}/revisions` holds
  the change itself, the newest first, of an entry in the trash too (`src/api/handlers/revision.ts`
  `handleRevisionList`, `src/database/repositories/revision.ts` `findByEntry`). So a search for what
  uses a file or an address reads the revisions (#687: two reviews each found an unpublished change
  the search had missed).
- `content.getVersioned` answers an entry's draft over its live columns, on a published entry
  too (`src/emdash-runtime.ts` `pluginGetVersioned`, `hydrateDraftData`). `content.unpublish`
  makes the entry a draft, drops its live revision and keeps its draft revision, making one
  from the live revision when there is none (`src/database/repositories/content.ts`
  `unpublish`), and `content.update` merges the fields it names into that draft
  (`updateDraftAware`). So a field the importer never names, the Announcement's Hidden tick,
  stays as staff saved it through an unpublish and every rewrite.
- `EMDASH_ENCRYPTION_KEY` encrypts one thing: a plugin setting whose schema type is `secret`
  (`src/plugins/settings.ts` `encodePluginSettingValue`, `isSecretField`; the key is read in
  `src/config/secrets.ts` alone). The stored value is then an envelope, a JSON object with
  `$emdash: "plugin-setting"`, `v`, `kid`, `iv` and `ciphertext`, and a setting of any other type
  is stored as given. Office Contact's settings are `string`, `email` and `url`
  (`./src/lib/office-contact-settings.ts`), so the key encrypts nothing: no `options` row held an
  envelope on the Production host, the rehearsal machine or the development runtime on 2026-12-24
  (#660; `./docs/operations/runtime-secret-recovery.md` §9.1.2 has the count).
- `src/config/secrets.ts` also keeps two secrets of EmDash's own in the database, as `options` rows made on first
  need: the preview secret `emdash:preview_secret`, which signs preview URLs, and `emdash:ip_salt`,
  the salt for hashing commenters' addresses. `EMDASH_PREVIEW_SECRET` and `EMDASH_IP_SALT` override
  them when set; `./.env.example` and the units in `./deploy/quadlet/` name neither. The resolved
  values are cached for the process's life, so a deleted row is made again only by a process that
  has not cached the old one (`src/config/secrets.ts` `resolveSecrets`, `resolveSecretsCached`).
- The site settings' `social` fields hold handles, not addresses: the Admin asks for an X handle,
  a Facebook page username, a YouTube channel ID or handle (`@emdash-cms/admin/dist/index.js`).
  The settings API patches `social` key by key and accepts only strings, so a handle can be
  emptied but not deleted (`src/settings/index.ts` `setSiteSettings`, `src/api/schemas/settings.ts`).
  The networks are twitter, github, facebook, instagram, linkedin and youtube; LINE is not one
  (`src/settings/types.ts`).

## Traceability

What EmDash records about who changed what, and when (#115; ADR 0005 builds on it).

- A publish records its time in `published_at` but not who published: after the route's permission
  check, `handleContentPublish` drops the `actor`
  (`src/astro/routes/api/content/[collection]/[id]/publish.ts`, `src/emdash-runtime.ts`). A publish promotes the draft revision, whose author is whoever saved it
  last, or creates a revision with no author when there is no draft
  (`src/database/repositories/content.ts` `publish`). Each save writes a revision with its author
  and time (`src/database/repositories/revision.ts`).
- The `content:beforePublish` policy hook receives the `actor` and the `origin`, but
  `content:afterPublish` receives neither. No plugin hook exists for schema, settings or user
  changes (`src/plugins/types.ts` `ContentPolicyEvent`, `ContentStateChangeEvent`, `PluginHooks`).
- Collections keep `created_at` and `updated_at`, and fields only `created_at`
  (`src/database/migrations/003_schema_registry.ts`). Menus keep both
  (`src/database/migrations/036_i18n_menus_and_taxonomies.ts`). Site settings (`site:` keys) and
  plugin settings are rows of the `options` table, which holds only a name and a value
  (`src/settings/index.ts`, `src/api/handlers/plugin-settings.ts`,
  `src/database/migrations/001_initial.ts`). None of them records who made the change.
- A role change and a disable go through `updateUser`, which sets `updated_at` with the new values
  and keeps neither the old value nor the actor (`src/astro/routes/api/admin/users/[id]/index.ts`,
  `src/astro/routes/api/admin/users/[id]/disable.ts`, `@emdash-cms/auth/src/adapters/kysely.ts`).
  A disable also deletes the user's OAuth tokens. An invite's row keeps `invited_by` and the role
  (`src/database/migrations/008_auth.ts`) and is deleted once the invite is accepted
  (`@emdash-cms/auth/src/invite.ts`). Revoking an API token deletes its row
  (`src/api/handlers/api-tokens.ts`).
- No route revokes a pending invite. The invite routes create one with `POST`, then answer
  `GET …/accept`, `POST …/complete` and `POST …/register-options`
  (`src/astro/integration/routes.ts`). The row stays in `auth_tokens` until the invite is accepted, so a task that creates an invite
  deletes its row with SQL by the invite's email. The row's `expires_at` is text
  (`src/database/migrations/008_auth.ts`).
- In development, with no other email provider, the console email provider writes each email to
  standard output, an invite's link and token included, so they reach the app's journal
  (`src/plugins/email-console.ts`). With no provider configured, the invite route returns the link
  in its answer instead (`src/astro/routes/api/auth/invite/index.ts`), and the Admin shows it to
  copy (`@emdash-cms/admin/dist/index.js` `InviteUserModal`). The link is valid for 7 days, and completing it consumes its token, so it works once
  (`@emdash-cms/auth/src/invite.ts` `TOKEN_EXPIRY_MS`, `completeInvite`).
- Each media item keeps `author_id` and `created_at` (`src/database/migrations/001_initial.ts`).
  The Admin takes and refreshes an entry's edit lock with `POST …/lock` and releases it with
  `DELETE` (`src/astro/routes/api/content/[collection]/[id]/lock.ts`).
- The `audit_logs` table has an actor, an IP, an action, a resource, details and a status
  (`src/database/repositories/audit.ts`). EmDash writes it only for plugin MCP tool calls and
  transfers (`src/emdash-runtime.ts` `handlePluginMcpTool`, `src/transfer/audit.ts`). No route reads
  it, and the package's exports leave out its repository. The development runtime held no rows on
  2026-11-01.
- The publish, schema, settings, user and token routes write no log line. Only `dev-bypass` and the
  first admin's OAuth setup do (`src/astro/routes/api/auth/dev-bypass.ts`).
- EmDash adds its middleware with `order: "pre"` (`src/astro/integration/index.ts`
  `buildMiddlewareEntries`). The `middleware.outer` option adds a project middleware ahead of it,
  which wraps the whole EmDash pipeline (`src/astro/integration/runtime.ts`).
  `./src/middleware/admin-change-log.ts` uses it (#115 comment 6559591057).
- EmDash's auth middleware answers some refusals itself, without calling `next()`: 401 for no
  session or an invalid token, and 403 for a missing `X-EmDash-Request` header, a token's scope or
  a disabled account (`src/astro/middleware/auth.ts`). A signed-in request has `locals.user` set
  by the time `next()` resolves.
- `./src/lib/admin-change-log.ts` names routes by the patterns EmDash injects, such as
  `/_emdash/api/content/[collection]/[id]/lock` (`src/astro/integration/routes.ts`).
- On local storage the Admin uploads a new media item in three requests: `POST …/media/upload-url`
  creates a pending item, then `PUT …/media/{id}/upload` and `POST …/media/{id}/confirm`.
  `POST /_emdash/api/media` uploads one directly (`src/astro/routes/api/media/upload-url.ts`,
  `src/storage/local.ts` `getSignedUploadUrl`, `src/astro/routes/api/media.ts`).
- The MCP endpoint at `/_emdash/api/mcp` is on unless the integration sets `mcp: false`, and it
  takes bearer tokens only (`src/astro/integration/runtime.ts`). Its tools include
  `content_publish`, `schema_create_field`, `schema_delete_collection`, and taxonomy and menu
  changes (`src/mcp/server.ts`).

## Authentication and setup

What production sign-in rests on, read for spec #450 on 2026-11-25.

- A passkey's relying party (`rpId`) and its expected origin come from the configured site URL,
  `EMDASH_SITE_URL` in this repository's units, and from the request's URL only when no site URL is
  set; the request's `Host` never decides them once it is set (`src/auth/passkey-config.ts`
  `getPasskeyConfig`, `src/api/public-url.ts` `getPublicOrigin`, read by each route that makes or
  checks a passkey, the first Administrator's included). Extra accepted origins (`EMDASH_ALLOWED_ORIGINS`) must be the site's own host or a
  subdomain of it, and an IP-literal site URL takes none (`src/auth/allowed-origins.ts`
  `validateAllowedOrigins`). So a passkey made under `songhealth.moph.go.th` works only at that
  name.
- With no email provider, this repository's production configuration, sign-in is by passkey only,
  and no supported route recovers a lost one: an Administrator's recovery link answers
  `EMAIL_NOT_CONFIGURED` (`src/astro/routes/api/admin/users/[id]/send-recovery.ts`). A user renames
  or deletes only their own passkeys, never their last one, and the Administrator's user routes
  read, update, disable and enable a user but reset no passkey
  (`src/astro/routes/api/auth/passkey/[id].ts`, `src/astro/routes/api/admin/users/[id]/index.ts`,
  `src/astro/routes/api/admin/users/[id]/disable.ts`,
  `src/astro/routes/api/admin/users/[id]/enable.ts`).
- The setup routes are public, under `/_emdash/api/setup` (`src/astro/middleware/auth.ts`
  `PUBLIC_API_PREFIXES`): until the first Administrator exists, anyone who reaches the site can
  start creating one. `POST …/setup/admin` refuses once a user exists
  (`src/astro/routes/api/setup/admin.ts`), so the site stays private until the Product Owner has
  set up the first Administrator.
- Both development bypasses, `…/auth/dev-bypass` and `…/setup/dev-bypass`, answer
  `403 FORBIDDEN` outside `astro dev` (`src/astro/routes/api/auth/dev-bypass.ts`,
  `src/astro/routes/api/setup/dev-bypass.ts`), which is how the production image runs.
- With no email provider one route still signs a user in without a passkey:
  `POST /_emdash/api/auth/magic-link/verify`, public under `/_emdash/api/auth/magic-link/`
  (`src/astro/middleware/auth.ts` `PUBLIC_API_PREFIXES`), consumes a `magic_link` or `recovery` row
  of the `auth_tokens` table and sets the session to that row's `user_id`; it reads no email setting
  (`src/astro/routes/api/auth/magic-link/verify.ts`, `@emdash-cms/auth/src/magic-link/index.ts`
  `verifyMagicLink`). Its `GET` sends the link to the Admin's `/_emdash/admin/login/magic-link`,
  which asks for a press of Continue ("The link works only once."), so a mail scanner's fetch does not
  use the link up. The row is deleted as it is read, and refused after its `expires_at`. EmDash writes
  such a row only through `sendMagicLink`, which needs an email sender and lives 15 minutes
  (`@emdash-cms/auth/src/magic-link/index.ts`). The Admin's sign-in screen still offers "Sign in
  with email link"; its route, `POST /_emdash/api/auth/magic-link/send`, answers
  `503 EMAIL_NOT_CONFIGURED` when no provider is active, after the body's check and its rate limit
  of three a client in five minutes (past it, a success-shaped `200` whatever the provider), and
  writes no row (`src/astro/routes/api/auth/magic-link/send.ts`;
  read on the rehearsal machine, #457). Under `astro dev`, and so on the development runtime, an
  email provider is always active: EmDash registers its console provider, which logs each email and
  keeps the last 100 in memory, whenever `import.meta.env.DEV` holds and no other provider is
  selected (`src/emdash-runtime.ts`, `src/plugins/email-console.ts`). There the route answers a
  success-shaped `200`, and the rate limit does not apply while no trusted proxy header gives the
  client's IP (`src/auth/rate-limit.ts` `checkRateLimit`: no IP, no limit). `EMAIL_NOT_CONFIGURED`
  is read on the production build (#513). A row stores the token's hash: the SHA-256 of the
  token's bytes, base64url without padding, the token 32 random bytes in the same encoding
  (`@emdash-cms/auth/src/tokens.ts` `generateToken`, `hashToken`; `./tests/node/admin-recovery.test.ts`
  calls `hashToken`). `auth_tokens` holds `hash`, `user_id`, `email`, `type`, `role`, `invited_by`,
  `expires_at` and `created_at`, the two dates as ISO text (`src/database/migrations/008_auth.ts`).
  `./scripts/admin-recovery.ts` writes one `recovery` row this way for the day no Administrator can
  sign in (#457 comment 7184244548).
- A session whose user is disabled is refused (`src/astro/middleware/auth.ts`), so a recovery row for
  a disabled account lets nobody in.
- One account holds several passkeys, each its own row of `credentials`, and signs in with any of
  them. The Admin's Security Settings (`/_emdash/admin/settings/security`, also "Security Settings"
  in the user menu) lists them, adds one with "Add Passkey", a name and "Register Passkey", and
  removes one with "Remove <name>" and a "Remove passkey?" confirmation; the Remove button shows only
  while more than one is listed (`@emdash-cms/admin/dist/index.js` `PasskeyList`, `PasskeyItem`;
  `src/astro/routes/api/auth/passkey/index.ts` answers `{ items }`). A removed passkey no longer
  signs in. Read on the rehearsal machine with two devices' passkeys on one account (#457). Adding
  one lists the account's passkeys as `excludeCredentials` (`@emdash-cms/auth/src/passkey/register.ts`
  `generateRegistrationOptions`), so a computer whose Windows Hello already holds one for the account
  makes no second one there: Edge 158 then saved it in its own password manager (#457).
- A sign-in is refused when the passkey's signature counter is not above the one stored at its last
  use, unless both are 0 ("possible cloned authenticator", `@emdash-cms/auth/src/passkey/authenticate.ts`
  `invalid_signature_counter`); the sign-in screen then stays as it was.
- The Admin's invitation dialog, with no email provider, says "No email provider configured. Share
  this link manually." and "This link expires in 7 days and can only be used once." The accept page
  (`/_emdash/admin/invite/accept?token=…`) shows the invited email, read-only, and the role ("You'll be
  joining as ADMIN"), takes an optional name and makes the passkey with "Create passkey"; the
  session is set by `POST …/auth/invite/complete`, and the page then waits on a success step. The
  same link again shows "Invalid or expired invite link" (`@emdash-cms/admin/dist/index.js`
  `InviteUserModal`, `RegisterStep`; read on the rehearsal machine, #457). An account's first visit
  to the Admin opens a "Welcome to EmDash" dialog closed by "Get Started".
- The user list's detail panel offers "Send Recovery Link", which posts to
  `…/admin/users/{id}/send-recovery` (`@emdash-cms/admin/dist/index.js`), the route that answers
  `EMAIL_NOT_CONFIGURED` with no email provider (above).
- `setup_complete` with no user left is a half-state setup resumes: both admin steps refuse only
  while a user exists (`ADMIN_EXISTS`, or `SETUP_COMPLETE` once the flag is set), and check the body
  after that count, before writing the setup state, so an empty body changes nothing
  (`src/astro/routes/api/setup/admin.ts`, `src/astro/routes/api/setup/admin-verify.ts`). The verify
  step takes only the browser that started the admin step, by a nonce cookie set then.
- An API token is checked by its hash alone, with no regard to the request's `Host`, so it
  works against the application's loopback address whatever name the request carries
  (`src/astro/middleware/auth.ts` `handleBearerAuth`, `src/api/handlers/api-tokens.ts` `resolveApiToken`).
  A request whose token is revoked or expired answers 401 `INVALID_TOKEN`, "Invalid or expired
  token", and is not served as a visitor's (`src/astro/middleware/auth.ts`; seen on the rehearsal
  machine for a revoked token, #660). The tokens' rows are in a Recovery Set, so a restore brings
  back a token revoked after the set was taken (#660).

## Database migrations and backup

- EmDash records each applied core migration, by name and time, in the `_emdash_migrations` table,
  the Kysely migrator's table under EmDash's name (`src/database/migrations/runner.ts`
  `MIGRATION_TABLE`, `createMigrator`); `getMigrationStatus` reads what is applied and pending
  from it. On the development runtime at `9929198` it held `001_initial` to
  `091_redirect_artifacts` (#221), and `./scripts/recovery-set.ts` records the names as a Recovery
  Set's migration state.
- On PostgreSQL the migrator locks with `pg_try_advisory_xact_lock`, and fails fast while another
  holds it (`src/database/pg-migration-lock.ts` `FailFastPostgresDialect`, which
  `src/db/postgres.ts` uses). The `_emdash_migrations_lock` table
  (`src/database/migration-lock.ts` `MIGRATION_LOCK_TABLE`) is written only by the SQLite adapter
  for D1, `LockingSqliteAdapter`.
- EmDash's own backup (`src/api/handlers/backup.ts`) wraps the content snapshot
  (`src/api/handlers/snapshot.ts` `generateSnapshot`) as JSON: every entry with its drafts,
  scheduled and trashed states, the schema, taxonomies, menus, widgets, revisions, media metadata
  and site settings. It leaves out users, sessions, credentials and tokens, secrets and the media
  files. `current/10-system-blueprint.md` §18 rules out such an export as the only backup, so
  `./scripts/recovery-set.ts` takes the whole database and media store instead (#221).
- A request that finds core migrations pending is answered by EmDash itself with HTTP 503,
  `Retry-After: 60` and a plain-text body, after a `console.error` line naming them
  (`src/astro/middleware.ts` `pendingMigrationsResponse`, `migrationRequiredResponse`); in manual
  migration mode a missing table gets the same answer. Songhealth's watch counts it as a 5xx, which
  the proxy's own notice (`Retry-After: 300`) is not (#462).

## Scheduled publishing

- On Node the runtime's own timer scheduler (`src/plugins/scheduler/node.ts`
  `NodeCronScheduler`) wakes within a minute (`MAX_INTERVAL_MS`) of the end of its last wake, a
  plugin's `cron` call included, and runs the scheduled
  publishing sweep with each wake, with no request (`src/emdash-runtime.ts`, the
  `setSystemCleanup` callback). A sweep that fails writes `[scheduled-publish] Sweep failed:` with
  `console.error`, and one collection's failure writes
  `[scheduled-publish] Sweep failed for "<slug>":` (`src/scheduled-publish.ts`); neither stops the
  application. Those lines reach the application unit's journal as standard error, where
  Songhealth's watch counts them (#462).

## Search and seeding

- Full-text search is SQLite-only: `enableSearch` throws on PostgreSQL (`src/search/fts-manager.ts`;
  ADR 0002).
- `extractPlainText` reads Portable Text: the span text of each block that has `children`, through
  `@portabletext/toolkit`'s `toPlainText`, which skips any other and puts a blank line between
  blocks (`@portabletext/toolkit/dist/index.js` `isPortableTextBlock`; EmDash asks for `^5.0.1`, and
  `./package-lock.json` holds 5.0.2), and of the custom blocks a `code` block's code and an `image`
  block's alt and caption (`src/search/text-extraction.ts` `extractCustomBlockText`). It reads
  nothing of a `blocks` field's typed blocks, such as an Evidence block's label, so
  `./src/lib/ita.ts` `evidenceLabels` gives the search those labels.
- Seed taxonomy terms are applied only with content (`src/seed/apply.ts`), and `emdash seed` opens
  SQLite only (`src/cli/commands/seed.ts`). The model-update step uses the schema and taxonomy APIs
  instead (`./scripts/model-update.mjs`).
- Applying a seed creates or updates only the taxonomies it declares and deletes none
  (`src/seed/apply.ts` `applySeed`), so the core `category` and `tag` stay on a database whose seed
  declares neither (`src/database/migrations/006_taxonomy_defs.ts`).
- Setup applies the seed with `onConflict: "skip"`, so a collection that exists keeps its settings
  (`src/astro/routes/api/setup/index.ts`). `emdash schema` lists, gets, creates and deletes
  collections and adds or removes fields, but cannot update a collection
  (`src/cli/commands/schema.ts`).
- `GET` and `POST /_emdash/api/schema/collections/{slug}/fields` list and create a collection's
  fields (`src/astro/routes/api/schema/collections/[slug]/fields/index.ts`). The create body takes a
  seed field's own keys (`src/seed/types.ts` `SeedField`, beside `SeedCollection` with its
  `urlPattern` and `SeedTaxonomyTerm`), and the collection list carries no fields (`src/api/schemas/schema.ts`
  `createFieldBody`, `src/api/handlers/schema.ts` `handleSchemaCollectionList`). A created field
  goes after the existing ones (`src/schema/registry.ts` `createField`). `PUT` on
  `…/fields/{field}` updates one
  (`src/astro/routes/api/schema/collections/[slug]/fields/[fieldSlug].ts`).
- `DELETE …/fields/{field}` deletes one and needs `schema:manage`: it removes the field's record
  and drops its column with the values stored in it, and clears the collection's title or date
  field when it named that field (`src/astro/routes/api/schema/collections/[slug]/fields/[fieldSlug].ts`,
  `src/schema/registry.ts` `deleteField`). A draft revision keeps the deleted field's key in its
  JSON, and publishing writes only the fields the collection still has
  (`src/content/known-fields.ts` `keepKnownFields`, `src/database/repositories/content.ts`
  `publish`). The model-update step deletes a Health Service's retired latitude and longitude
  through it (#546).
- `POST /_emdash/api/schema/collections` creates a collection without fields and takes no title or
  date field, which only the update sets (`src/api/schemas/schema.ts` `createCollectionBody`,
  `updateCollectionBody`). Setup creates a seed collection with the source `seed` and sets those
  two in a second write, once the fields exist (`src/seed/apply.ts` `applyDisplayDateFields`).
  They are the only fields of its own a collection's Admin list can sort by
  (`src/api/handlers/content.ts`, the `sortableExtras` of the list handler).
- An `integer` field is an `INTEGER` column that takes whole numbers only (`src/schema/types.ts`
  `FIELD_TYPE_TO_COLUMN`, `src/schema/zod-generator.ts`). On PostgreSQL that is the 32-bit
  `integer` type (`src/schema/registry.ts` `COLUMN_TYPE_TO_DATA_TYPE`; `src/transfer/analyze/values.ts`
  `INT4_MAX`), which holds any whole number of up to nine digits; `./src/lib/ita.ts`
  `fiscalYearOf` reads a fiscal year of that length from an address.
- An API token reads `/_emdash/api/taxonomies` with the `content:read` scope and creates terms with
  `taxonomies:manage` (`src/astro/middleware/auth.ts`). A term list is a tree for a hierarchical
  taxonomy, and `?includeCounts=false` skips the per-term counts (`src/api/handlers/taxonomies.ts`
  `handleTermList`, `src/api/schemas/taxonomies.ts` `termListQuery`).
- `DELETE /_emdash/api/taxonomies/{name}` removes a taxonomy with its terms and their content
  assignments and needs `taxonomies:manage`. Nothing guards the core `category` and `tag`
  (`src/astro/routes/api/taxonomies/[name].ts`, `src/api/handlers/taxonomies.ts`
  `handleTaxonomyDelete`).

## WordPress import

Read on 2026-11-06 for Feature 005, the WordPress migration (`09`).

- The REST source only probes a site and asks for a WXR upload; it imports nothing
  (`src/import/sources/wordpress-rest.ts`). The Admin imports from a WXR file or through the
  EmDash Exporter plugin installed on the WordPress site (`src/import/sources/wxr.ts`,
  `src/import/sources/wordpress-plugin.ts`).
- Both write the fixed fields `title`, `content`, `excerpt` and `featured_image`
  (`src/astro/routes/api/import/wordpress/execute.ts`,
  `src/astro/routes/api/import/wordpress-plugin/execute.ts`). The Admin sends the analysed
  `requiredFields` (`title`, `content`, `excerpt`, plus `featured_image` for a post type with
  thumbnails) to the prepare step, which creates each one the target collection lacks
  (`src/astro/routes/api/import/wordpress/analyze.ts`,
  `src/astro/routes/api/import/wordpress/prepare.ts`, `@emdash-cms/admin/dist/index.js`
  `prepareWxrImport`). A create writes one column per data key, so without that step the insert
  fails on the missing column (`src/database/repositories/content.ts` `create`). Songhealth's
  collections name those fields `body` and `summary`.
- A mapping sends one post type to one collection (`src/import/types.ts` `PostTypeMapping`). The
  plugin import puts ACF values and custom meta only into fields with the same slug
  (`src/astro/routes/api/import/wordpress-plugin/execute.ts`).
- `publish` becomes published and every other status a draft. The WordPress date becomes
  `createdAt`, and `publishedAt` for a published item
  (`src/astro/routes/api/import/wordpress/execute.ts` `mapStatus`).
- The media step downloads each attachment through `ssrfSafeFetch`, which uses the global `fetch`
  and so verifies TLS, and reuses a media item whose content hash the library already holds
  (`src/astro/routes/api/import/wordpress/media.ts`, `src/security/ssrf.ts`). An ordinary upload,
  `POST /_emdash/api/media`, hashes the file too and, unless `deduplicate` is `false`, answers with
  the existing item of the same hash (`src/astro/routes/api/media.ts`, `src/api/schemas/media.ts`
  `mediaUploadDeduplicateForm`); the upload-URL flow does so when the client sends the hash, and
  the type and size match (`src/astro/routes/api/media/upload-url.ts`).
- Every `/_emdash/api/import` route needs the `admin` scope from an API token
  (`src/astro/middleware/auth.ts`).
- The CLI has no import command: `src/cli/commands/import/wordpress.ts` is not registered in
  `src/cli/index.ts`.
- The package's main entry exports the WXR parsers `parseWxr` (a stream) and `parseWxrString`, and
  `parseWxrDate` (`src/index.ts`, `src/import/index.ts`), and plain Node 26.13.0 loads it, in about
  1.2 s (checked 2026-11-07 for #177). `./scripts/migration/legacy-site.ts` reads the Legacy site's
  export with `parseWxr`, which gives an attachment its post meta (below), and `parseWxrDate`.
- Both parsers put every item but an attachment into `posts`, with its post meta in `meta` by
  key, and its tags in `tags` by the `nicename` of each `post_tag` category. An item's `<category>` of a custom taxonomy, neither `category` nor `post_tag`, goes into
  `customTaxonomies` under its `domain`, by its `nicename` as the export writes it. The name comes
  from the export's `<wp:term>` entries (`terms`), and from the item's `taxonomyLabels` when it
  differs from the slug, keyed by the taxonomy and the slug joined by U+0000
  (`src/cli/wxr/parser.ts` `parseWxr`, `parseWxrString`, `captureItemCategoryLabel`).
- `parseWxrString` gives an attachment its ID, title, `wp:attachment_url` and date, and an empty
  `meta`: it keeps the attachment's post meta, such as the alt text `_wp_attachment_image_alt`, on
  the item it drops. The streaming `parseWxr` shares the item's `meta` with the attachment. Neither
  gives an attachment its item's `excerpt:encoded`, where WordPress keeps a caption
  (`src/cli/wxr/parser.ts` `WxrAttachment`), so `./scripts/migration/legacy-site.ts` `captionsOf`
  reads that one field from the export's text.
- `parseWxrString` leaves `site` empty for a WordPress export: it reads the site's fields only as
  direct children of `<rss>`, while WordPress writes them inside `<channel>`
  (`src/cli/wxr/parser.ts` `parseWxrString`); `parseWxr` fills it. `./scripts/migration/plan.ts`
  names the Legacy site's host itself.
- `parseWxrDate(gmt, pubDate, local)` reads the GMT date as UTC unless it is empty or
  `0000-00-00 00:00:00`, else the RFC 2822 `pubDate`, else the site's own date and time, and gives
  none when neither of those two parses. A GMT date that JavaScript's `Date` cannot read gives an
  Invalid Date, not the next date; one it can read but that names no day, such as 2025-02-30,
  rolls over into the next month (`src/import/sources/wxr.ts` `parseWxrDate`, `WXR_ZERO_DATE`).
  `./scripts/migration/legacy-site.ts` takes an Invalid Date as no date.
- EmDash's converter package, `@emdash-cms/gutenberg-to-portable-text` 1.1.0, turns block-editor
  markup into Portable Text with `gutenbergToPortableText`, and plain HTML, such as an ACF WYSIWYG
  value, with `htmlToPortableText`, which parses with parse5
  (`@emdash-cms/gutenberg-to-portable-text/dist/index.d.mts`,
  `@emdash-cms/gutenberg-to-portable-text/package.json`). `htmlToPortableText(html, { keyGenerator })`
  makes its keys with that function, and random ones without it, and matches block
  elements with `BLOCK_ELEMENT_PATTERN` (`@emdash-cms/gutenberg-to-portable-text/dist/index.mjs`).
  Called with its edge inputs for #178: plain Node loads it; a `<br>` inside a `<p>` is a line break
  in the span's text, and a `<br>` between loose inline text starts a new block; an `<img>` becomes
  an `image` block whose `_ref` is the address as written; an element it does not know, such as an
  `<iframe>` or a `<table>`, has no block of its own, and only any text inside it comes through as
  text blocks; a `<pre>` becomes a `code` block and an `<hr>` a `break` block; empty or blank HTML
  gives no blocks. `./scripts/migration/import-plan.ts` reports the pictures and embeds from the
  HTML. Inside a block, one address has one `link` mark across all its runs, and an `<a>` with no
  text leaves its mark in `markDefs` with no run
  (`@emdash-cms/gutenberg-to-portable-text/dist/index.mjs` `walkNodes`, `getMarkForElement`, read
  for #180); `./scripts/migration/moit-plan.ts` reads both. Only a top-level `block` holds
  `markDefs` (`dist/index.mjs` `htmlToPortableText`, read for #181), so
  `./scripts/migration/import-plan.ts` rewrites a body's links there.

## Native API for tests

- `POST /_emdash/api/admin/api-tokens` with `{name, scopes, expiresAt?}` answers **201**, the token
  in `data.token` and shown only then; `GET` lists `data.items` (`id`, `name`, …), and
  `DELETE …/api-tokens/{id}` revokes one (`src/astro/routes/api/admin/api-tokens/index.ts`
  `unwrapResult(result, 201)`, `src/astro/routes/api/admin/api-tokens/[id].ts`). A script that
  makes one revokes its earlier namesakes first (`./scripts/rehearsal-pictures.ts` `token`, #458: a
  check for 200 left a made token unkept). The route takes an Administrator, signed in or by an
  `admin`-scoped token, which the `/_emdash/api/admin` rule asks for
  (`src/astro/routes/api/admin/api-tokens/index.ts` `Role.ADMIN`, `src/astro/middleware/auth.ts`
  `SCOPE_RULES`), so one `admin` token can make narrower ones (#459). In the Admin the same page is
  `/_emdash/admin/settings/api-tokens`: each scope is a choice, such as "Settings Read"
  (`settings:read`), "Settings Manage" (`settings:manage`) and "Media Write" (`media:write`,
  "Upload and delete media"), and the expiry is "No expiry", "7 days", "30 days", "90 days" or "1
  year" (`@emdash-cms/admin/dist/index.js` 1.1.0 `API_TOKEN_SCOPE_VALUES`, `EXPIRY_OPTIONS`).
- `GET /_emdash/api/settings` needs `settings:read` and `POST` needs `settings:manage`, by a token's
  scope and by the user's permission; the `POST` body takes `tagline` among the site's settings
  (`src/astro/routes/api/settings.ts`, `src/api/schemas/settings.ts` `settingsUpdateBody`,
  `src/astro/middleware/auth.ts` `SCOPE_RULES`). `POST /_emdash/api/media` takes a multipart `file`
  with the `media:write` scope and the `media:upload` permission (`src/astro/routes/api/media.ts`).
  #459 set T022's validation tagline and uploaded its picture this way on the rehearsal machine; a
  `settings:read` token's `POST` answered 403.
- The Media Library, for a browser script (`@emdash-cms/admin/dist/index.js` 1.1.0, its `Tabs` from
  `@cloudflare/kumo`; read in #458's runs): the grid/list switch is a group "View mode" of **tabs**
  "Grid view" and "List view", not buttons; each item is a button named by its filename
  (`"aria-label": item.filename`); an item opens a dialog "Media details" whose tabs are "Details",
  "Edit image" (the focal point) and "Used in". The gallery block's picker (multiple) shows the
  selection tray as `section[aria-labelledby="media-picker-selection"]`.
- A native list answers one page of at most 100 items (`limit`), with `nextCursor` while more remain
  (`src/api/schemas/common.ts` `cursorPaginationQuery`).
- `POST …/content/{collection}/{id}/publish` accepts `publishedAt` to backdate a publication
  (`src/astro/routes/api/content/[collection]/[id]/publish.ts`).
- `POST …/preview-url` mints a draft's signed preview link
  (`src/astro/routes/api/content/[collection]/[id]/preview-url.ts`).
- A slug change adds a 301 redirect from the old address with `auto: true`
  (`src/database/repositories/redirect.ts`). `GET /_emdash/api/redirects` lists redirects and
  takes `search` and `limit`; each item carries `id`, `source` and `auto`.
  `DELETE /_emdash/api/redirects/{id}` removes one (`src/astro/routes/api/redirects/index.ts`,
  `src/astro/routes/api/redirects/[id].ts`, `src/api/schemas/redirects.ts`). `limit` is at most
  100; more answers 400 `VALIDATION_ERROR` (`src/api/schemas/common.ts`
  `cursorPaginationQuery`). `POST /_emdash/api/redirects` with `{source, destination, type}`
  answers 201 with the redirect, `enabled: true` and `auto: false` (`requirePerm`
  `redirects:manage`, `unwrapResult(result, 201)`); #516 made `/complaint-compliment` →
  `/contact/feedback` (301) on the Production host so. An API token needs the `admin` scope for
  these routes: `SCOPE_RULES` has no redirects entry, and an unmatched route falls to the
  fail-closed default ("No rule matched — default to admin scope",
  `src/astro/middleware/auth.ts`).
  `PUT /_emdash/api/redirects/{id}` changes any of `source`, `destination`, `type`, `enabled`
  and `groupName` and leaves the rest (`src/api/schemas/redirects.ts` `updateRedirectBody`), which keeps an address
  that already has a redirect from needing a second one (#687).
  `./tests/browser/cms.helpers.ts` `deleteAutoRedirects` removes the ones a suite's slug changes
  left.
- EmDash's redirect middleware matches `url.pathname` exactly, with or without its last slash, and
  skips a path that ends in a file extension (`ASSET_EXTENSION`), which matches no rule and logs no
  miss, so a direct file address goes to the router and answers 404
  (`src/astro/middleware/redirect.ts`). Astro decodes a request's path and sets it back on that URL,
  so a non-ASCII character reaches the middleware in upper-case hex however the request wrote it, and
  a source stored in lower-case hex, as WordPress writes a Thai slug, never matches (astro 7.4.14
  `astro/dist/core/fetch/fetch-state.js`, its constructor's `setPathname`, read for #180).
  `POST /_emdash/api/redirects` answers `CONFLICT` for a source
  that exists, compared exactly (`src/api/handlers/redirects.ts` `handleRedirectCreate`), and needs
  `redirects:manage`, an Administrator's (`@emdash-cms/auth/src/rbac.ts`). An API token needs the
  `admin` scope for it: the redirect routes have no `SCOPE_RULES` entry, a route without one needs
  `admin` (`src/astro/middleware/auth.ts`), and `admin` holds every other scope
  (`@emdash-cms/auth/src/tokens.ts` `hasScope`), so `./scripts/migration.ts` runs on such a token.
  A destination may be the homepage, `/` (`src/api/schemas/redirects.ts` `urlPath`, `src/redirects/destination.ts`
  `isSiteRelativeDestination`).
- `GET /_emdash/api/redirects/404s` lists the 404 log. With `redirects:manage`, `DELETE` on it
  clears the whole log and answers `{ deleted }`, and `POST` with `olderThan` prunes it by age; no
  entry can be removed alone (`src/astro/routes/api/redirects/404s/index.ts`,
  `src/api/handlers/redirects.ts` `handleNotFoundClear`).
  `./scripts/dev-runtime-residue.sh --clear-404-log` calls the `DELETE`.
- A 404 log entry keeps the missed path without its query string, with the request's `Referer` and
  `User-Agent`, and the list answers them as `referrer` and `userAgent`. A repeated miss of one path
  adds a hit and keeps the latest referrer (`src/astro/middleware/redirect.ts`,
  `src/database/repositories/redirect.ts` `log404`). EmDash reads `Referer` nowhere else but an
  OAuth error redirect and the request metadata it hands plugins, never for an access decision
  (`src/astro/routes/api/auth/oauth/[provider].ts`, `src/plugins/request-meta.ts`).
  `./playwright.config.ts` sends a `songhealth-unknown-` referrer with every test request, so
  `./scripts/dev-runtime-residue.sh` counts a test's miss as the tests' even where its path cannot
  carry the mark, such as a fiscal year's `/ita/2404`.
- `GET /_emdash/api/auth/dev-bypass` answers only in development (`403` elsewhere, "Authentication
  and setup"), and signs in one account, the
  Administrator `dev@emdash.local`, which it creates when missing
  (`src/astro/routes/api/auth/dev-bypass.ts` `handleDevBypass`). `./tests/browser/cms.helpers.ts`
  `openDevAdminSession` and `./scripts/capture-admin.ts` sign in through it.
- A content API request with no token and no session is refused before its route runs. A
  state-changing one without `X-EmDash-Request: 1` answers `403 CSRF_REJECTED`; any other answers
  `401 NOT_AUTHENTICATED` (`src/astro/middleware/auth.ts`). The development runtime answered both
  on 2026-10-30, and a `POST` to `/_emdash/api/media` with neither answers the same 403 before its
  body is read (the rehearsal machine, #630). The body of each such refusal is EmDash's error shape,
  `{"success":false,"error":{"code":…,"message":…}}` (`src/api/error.ts` `apiError`). A request with
  a Bearer token skips that header check, since a token is not an
  ambient credential (same file, `handleBearerAuth`). Public API routes check CSRF by `Origin` instead (`src/api/csrf.ts`
  `checkPublicCsrf`). `./tests/browser/cms.helpers.ts` `anonymousRequest` sends no such header.
- EmDash turns Astro's own origin check off (`security.checkOrigin: false`,
  `src/astro/integration/index.ts`), so nothing outside `/_emdash` checks a post's `Origin`: the
  only calls of `checkPublicCsrf` are the public API routes' and the public plugin routes'
  (`src/astro/middleware/auth.ts:202` and `:227`, `grep -rn 'checkPublicCsrf(' src`).
  `checkPublicCsrf` accepts the request's origin or the public one (`getPublicOrigin`: the
  integration's `siteUrl`, then `EMDASH_SITE_URL` or `SITE_URL`), and lets a post with no `Origin`
  through. Astro 7.4.14's own check lets a form post with neither `Origin` nor `Sec-Fetch-Site`
  through, takes `Sec-Fetch-Site: same-origin` or `none` whatever the `Origin`, and refuses any
  other `Sec-Fetch-Site` (`astro/dist/core/app/origin-check.js` `isForbiddenCrossOriginRequest`,
  #610).
  `./src/lib/feedback.ts` checks the Feedback Action's posts itself, with the request's origin and
  `EMDASH_SITE_URL`, and refuses a missing `Origin` (#514). Behind the proxy the request's origin
  is `localhost` at the server's port (astro 7.4.14, `./src/lib/site-identity.ts` `ownSiteOrigin`),
  so `EMDASH_SITE_URL` is the one a browser's `Origin` matches (#610).
- A create takes `references: { field: [id] }` and `taxonomies: { name: [slug] }`. Terms are created
  and deleted at `/_emdash/api/taxonomies/{name}/terms[/{slug}]`. `./tests/browser/cms.helpers.ts`
  wraps all of these. A selection names entries outside the trash, whatever their status, by ID or
  by slug within the relation's other collection, and keeps the order given; a name that matches
  none refuses the create before it writes (`src/api/handlers/relations.ts`
  `resolveReferenceTargets`, `src/database/repositories/content.ts` `findManyByIdOrSlug`).
  `./scripts/migration/writer.ts` names Documents by slug, after creating them.
- `GET …/content/{collection}/{id}` takes an id or a slug, and finds only an entry outside the trash
  (`src/api/handlers/content.ts` `handleContentGet`, `src/database/repositories/content.ts`
  `findByIdOrSlug`).
- A slug stays taken while its entry is in the trash: the table's `UNIQUE (slug, locale)` covers
  trashed rows, and a create with that slug answers `409 SLUG_CONFLICT`
  (`src/database/migrations/019_i18n.ts`, `src/api/handlers/content.ts`).
  `POST …/{id}/restore` brings a trashed entry back as a draft: it clears the live revision and the
  schedule (`src/database/repositories/content.ts` `restore`). `./scripts/demo-dataset/plan.ts`
  therefore restores the dataset's trashed entries and publishes them again.
  The restore keeps `published_at`. `GET …/content/{collection}/trash` lists the trashed entries
  (`src/astro/routes/api/content/[collection]/trash.ts`), so a publish that hands an entry its
  own `publishedAt` back puts it on the site as it was (run on the rehearsal machine, #687).
- `GET /_emdash/api/media` takes `q`, a case-insensitive part of a filename
  (`src/api/schemas/media.ts` `mediaListQuery`, `src/database/repositories/media.ts`
  `applyListFilters`).
- A term list counts each term's entries as the public site sees them: published, or scheduled and
  due, and not in the trash (`src/api/handlers/taxonomies.ts` `handleTermList`,
  `src/taxonomies/term-counts.ts` `fetchVisibleTermCounts`).
