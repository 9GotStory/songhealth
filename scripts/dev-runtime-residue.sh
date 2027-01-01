#!/usr/bin/env bash
# Songhealth development runtime — RESIDUE (#53 retro): a count of what test runs leave behind,
# through the native API with the development PAT, which is never printed. It changes nothing
# unless --clear-404-log is given. Synthetic
# fixtures carry the mark songhealth-f002-synthetic (tests/browser/cms.helpers.ts
# SYNTHETIC_FIXTURE_MARK), requests for missing pages use songhealth-unknown- paths, and every
# browser-test request carries a songhealth-unknown- referrer, which the 404 log keeps
# (playwright.config.ts).
#   scripts/dev-runtime-residue.sh [--clear-404-log | --clear-404-log-including-others]
# Entries (live or in trash), media, terms, bylines, redirects and menu items must all be gone after
# a task run, and no Office Contact value or social handle may hold the mark: any that remain are
# listed and the exit status is 1. A fixture writes every Office Contact key at once, so a marked
# value means its unmarked neighbours are a test's too, and `demo-dataset.ts add` replaces them all
# with the dataset's (#316 retro: a full suite failed on /contact while the count read NONE).
# What the e-GP importer keeps must be gone too, whatever its marks: the notices, the records of
# their addresses and the last run. No native route lists them, so they are counted in the
# database (#684 retro: a suite's notice stayed for a day while the count read NONE). Its pause
# switch left off is residue as well: the runtime would start a run of 1,620 requests for e-GP's
# feed, and one more for each notice, each Sunday at 19:00 (#685).
# EmDash's 404 log keeps the tests' misses too, but they can be removed only by clearing the log or
# pruning it by age, not one by one, so those are counted without failing
# (docs/operations/development-quadlet.md). A miss without the synthetic marks, such as one a person
# met while browsing, is counted, 0 included, so an evidence record can quote an empty log, and
# listed by its path and time (#151 retro). The demo dataset's entries (slugs that start with demo-,
# scripts/demo-dataset/plan.ts) are all published while it is installed. One that is not, such as an
# entry a browser suite returned to draft and failed to give back, is listed and the exit status is
# 1: `scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add` publishes it again (#244 retro).
# One that has lost a link to another entry is listed the same way, and `add` links it again (#712
# retro: a suite's save took both Documents off /about while the count read NONE).
# The RESIDUE line reads FOUND whenever the exit status is 1, naming an incomplete demo dataset
# (#367 retro: "RESIDUE: NONE" above "DEMO DATASET: INCOMPLETE" read as clean in a `tail -2`).
# --clear-404-log first clears that log through the native API, just before the Product Owner's
# review (#67 retro), and only while every miss in it is synthetic: otherwise it lists the others,
# clears nothing and exits 3 (#123 retro). --clear-404-log-including-others clears them too, once
# someone has looked at them. Exit status 2: the count or the clear failed, or a wrong argument.
# Its last line counts the database connection errors in the app's journal over the last hour,
# the span of a full suite: a run that failed on a timeout or a 500 while the database dropped its
# connections is the host's, not the change's (#246 retro: two cases of the last suite failed while
# another project's containers loaded the host). The line never changes the exit status.
set -uo pipefail
# shellcheck source=scripts/dev-runtime-common.sh
. "$(dirname "${BASH_SOURCE[0]}")/dev-runtime-common.sh"

case ${1:-} in
  "") clear=none ;;
  --clear-404-log) clear=synthetic ;;
  --clear-404-log-including-others) clear=all ;;
  *) echo "usage: ${0##*/} [--clear-404-log | --clear-404-log-including-others]" >&2; exit 2 ;;
esac

[[ -s $STATE_DIR/dev-pat && $(stat -c %a "$STATE_DIR/dev-pat") == 600 ]] \
  || die "the development PAT $STATE_DIR/dev-pat is missing or not mode 0600"
# Notices, records and runs; empty when the database did not answer, which the count reports.
importer=$(db_sql "SELECT count(*) FILTER (WHERE collection = 'notices'),
  count(*) FILTER (WHERE collection = 'entries'),
  (SELECT count(*) FROM options WHERE name = 'plugin:songhealth-egp-importer:state:run'),
  (SELECT count(*) FROM options
    WHERE name = 'plugin:songhealth-egp-importer:settings:paused' AND value::text = 'false')
  FROM _plugin_storage WHERE plugin_id = 'songhealth-egp-importer'") || importer=
# A line for each demo entry that has lost a link; "unread" when the runtime did not answer.
links=$(SONGHEALTH_REHEARSAL_ACCESS='' SONGHEALTH_DEV_ACCESS=$STATE_DIR/dev-pat PLAYWRIGHT_BASE_URL=$ORIGIN \
  node "$(dirname "${BASH_SOURCE[0]}")/demo-dataset.ts" links) || links=unread
python3 -I - "$STATE_DIR/dev-pat" "$ORIGIN" "$clear" "$importer" "$links" <<'PY'
import json, sys, urllib.error, urllib.parse, urllib.request

AUTH = {"Authorization": "Bearer " + open(sys.argv[1]).read().strip()}
origin = sys.argv[2]
clear = sys.argv[3]
FIXTURE = "songhealth-f002-synthetic"
DEMO = "demo-"
MISSES = (FIXTURE, "songhealth-unknown-")


def get(path, **query):
    url = origin + path + ("?" + urllib.parse.urlencode(query) if query else "")
    request = urllib.request.Request(url, headers=AUTH)
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)["data"]


def every(path, **query):
    """Every item of a native list, following nextCursor."""
    cursor = None
    while True:
        data = get(path, limit=100, **query, **({"cursor": cursor} if cursor else {}))
        yield from data["items"]
        cursor = data.get("nextCursor")
        if not cursor:
            return


def is_marked(item, marks=(FIXTURE,)):
    return any(m in json.dumps(item, ensure_ascii=False) for m in marks)


def marked(items, marks=(FIXTURE,)):
    return sum(1 for item in items if is_marked(item, marks))


def other_misses():
    """The 404 log's misses without the synthetic marks, by path and time: never an IP or agent."""
    return [
        f"{item['path']} at {item['createdAt']}"
        for item in every("/_emdash/api/redirects/404s")
        if not is_marked(item, MISSES)
    ]


try:
    if clear == "synthetic" and (others := other_misses()):
        for miss in others:
            print(f"404 log, not synthetic: {miss}")
        print("404 log NOT cleared: look at the misses above, then clear with "
              "--clear-404-log-including-others")
        sys.exit(3)
    if clear != "none":
        # emdash 1.1.0 clears the whole log or nothing, with redirects:manage
        # (src/astro/routes/api/redirects/404s/index.ts).
        request = urllib.request.Request(
            origin + "/_emdash/api/redirects/404s", method="DELETE", headers=AUTH
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            print(f"404 log cleared: {json.load(response)['data']['deleted']} entries")
    left = {}
    demo = 0
    demo_unpublished = []
    for collection in get("/_emdash/api/schema/collections")["items"]:
        slug = collection["slug"]
        entries = list(every(f"/_emdash/api/content/{slug}"))
        left[f"{slug} entries"] = marked(entries)
        for entry in entries:
            if str(entry.get("slug") or "").startswith(DEMO):
                demo += 1
                if entry.get("status") != "published":
                    demo_unpublished.append(f"{slug}/{entry['slug']}")
        left[f"{slug} entries in trash"] = marked(every(f"/_emdash/api/content/{slug}/trash"))
    left["media"] = marked(every("/_emdash/api/media"))
    for taxonomy in get("/_emdash/api/taxonomies")["taxonomies"]:
        name = taxonomy["name"]
        left[f"{name} terms"] = marked(get(f"/_emdash/api/taxonomies/{name}/terms")["terms"])
    for menu in get("/_emdash/api/menus"):
        name = menu["name"]
        left[f"{name} menu items"] = marked(get(f"/_emdash/api/menus/{name}")["items"])
    contact = get("/_emdash/api/admin/plugins/songhealth-office-contact/settings")["values"] or {}
    left["Office Contact values"] = marked(contact.values())
    left["social handles"] = marked((get("/_emdash/api/settings").get("social") or {}).values())
    left["bylines"] = marked(every("/_emdash/api/admin/bylines", search=FIXTURE))
    left["redirects"] = marked(every("/_emdash/api/redirects", search=FIXTURE))
    misses = marked(every("/_emdash/api/redirects/404s"), MISSES)
    others = other_misses()
    notices, records, runs, unpaused = map(int, sys.argv[4].split("|"))
except (OSError, KeyError, ValueError) as error:  # urllib's errors and timeouts are OSErrors
    reason = error.code if isinstance(error, urllib.error.HTTPError) else type(error).__name__
    print(f"RESIDUE: UNKNOWN (the {'clear or the ' if clear != 'none' else ''}count failed: {reason})")
    sys.exit(2)

if sys.argv[5] == "unread":
    print("RESIDUE: UNKNOWN (the demo dataset's links were not read: "
          "scripts/dev-runtime-env.sh node scripts/demo-dataset.ts links)")
    sys.exit(2)
demo_unlinked = sys.argv[5].splitlines()

for kind, count in left.items():
    if count:
        print(f"LEFT: {count} synthetic {kind}")
if notices or records or runs:
    print(f"LEFT: the e-GP importer keeps {notices} notices, {records} address records and {runs} runs "
          "(docs/operations/development-quadlet.md \"Residue\")")
if unpaused:
    print("LEFT: the e-GP importer's pause switch is off: it starts a run each Sunday at 19:00 "
          "(docs/operations/development-quadlet.md \"Residue\")")
print(f"404 log: {misses} synthetic misses counted, not cleared (--clear-404-log clears them)")
print(f"404 log: {len(others)} misses without the synthetic marks")
for miss in others:
    print(f"404 log, not synthetic: {miss}")
print(f"demo dataset: {demo} entries, {len(demo_unpublished)} not published, "
      f"{len(demo_unlinked)} with a link lost")
for entry in demo_unpublished:
    print(f"demo dataset, not published: {entry}")
for entry in demo_unlinked:
    print(f"demo dataset, link lost: {entry}")
incomplete = bool(demo_unpublished or demo_unlinked)
if incomplete:
    print("DEMO DATASET: INCOMPLETE (scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add)")
if left["Office Contact values"] or left["social handles"]:
    print("SETTINGS: a test's (scripts/dev-runtime-env.sh node scripts/demo-dataset.ts add)")
found = any(left.values()) or notices or records or runs or unpaused
if incomplete:
    print("RESIDUE: FOUND (the demo dataset is incomplete)")
else:
    print("RESIDUE: FOUND" if found else "RESIDUE: NONE")
sys.exit(1 if found or incomplete else 0)
PY
status=$?
# LC_ALL=C: the host's Thai locale gives journalctl dates it then cannot select by.
errors=$(LC_ALL=C journalctl --user -u "$APP" --since "-1h" --no-pager 2>/dev/null \
  | grep -E 'Connection terminated unexpectedly|not yet accepting connections' || true)
if [[ -n $errors ]]; then
  echo "database: $(wc -l <<<"$errors") connection errors in the app's journal in the last hour, the first at $(head -1 <<<"$errors" | cut -c1-15)"
else
  echo "database: 0 connection errors in the app's journal in the last hour"
fi
exit "$status"
