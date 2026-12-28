#!/usr/bin/env bash
# A ticket's evidence round on the development runtime: the browser suites, the public-read suite,
# verify and residue, each with its time and its whole output in a file, for the ticket's evidence
# log (#653 retro: fourteen tickets and Releases had each written their own).
#   scripts/evidence-round.sh <out-dir> [--wait] [--before-review] [--suites <suite>...]
# `--suites` runs the suites it names, such as public-news, with the three that read the shared
# parts on every page (SHARED below), in place of the full suite (#693 retro: the list
# scripts/suites-for-change.ts gives held 24 to 31 of 39 suites for four page tickets).
# It is the last step before the pull request: it refuses, exit 2, while <out-dir>'s ticket folder
# (.tmp/<ticket>/runs/<out-dir>) holds no /code-review report, reviews/<sha>..<sha>-<axis>.md,
# since a fix after it needs a second round (#693 retro: two rounds of about 50 minutes). It refuses
# too while a suite changed since a report's first commit has not passed whole as it stands, by
# scripts/whole-suites.sh (#696 retro: a 20-minute round was the first run of a whole suite).
# A suite `--suites` names that scripts/whole-suites.sh has passed at this very commit is not run
# again: the round names the file of that run (#697 retro). The full suite always runs whole.
# `--before-review` is for a run no review comes before, such as a Release's, and asks for neither.
# Run it from the ticket's worktree once scripts/dev-runtime-update.sh has promoted its HEAD, and
# commit nothing there until it ends: the public-read suite compares HEAD with the served commit. It
# refuses a HEAD the runtime does not serve, and a worktree with changes, before the long suite
# starts. Every step runs whatever the one before it did. Exits 1 when any step failed.
# It also refuses a workstation short of memory, exit 3 (#682 retro: other work shared the host,
# and Claude Code stopped the round for low memory after 133 cases, 4006 MiB being available two
# minutes later; the next round ran through from 9205 MiB). `--wait` reads the memory every 30 s
# instead, for 45 minutes at most, then reads HEAD and the worktree again. Each reading is in
# <out-dir>/room.txt. EVIDENCE_ROUND_MIN_MIB moves the bar, 6000 MiB of MemAvailable, which rests
# on that one round.
set -uo pipefail
usage="usage: scripts/evidence-round.sh <out-dir> [--wait] [--before-review] [--suites <suite>...]"
SHARED=(public-cards public-demo-dataset public-shell)
[[ -n ${1:-} && $1 != --* ]] || {
  echo "$usage" >&2
  exit 2
}
out=$1
shift
wait="" reviewed="" named=()
while (($# > 0)); do
  case $1 in
    --wait) wait=1 ;;
    --before-review) reviewed=1 ;;
    --suites)
      shift
      named=("$@")
      ((${#named[@]} > 0)) || {
        echo "$usage" >&2
        exit 2
      }
      break
      ;;
    *)
      echo "$usage" >&2
      exit 2
      ;;
  esac
  shift
done
mkdir -p "$out" || exit 2
out=$(cd "$out" && pwd)
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2
suites=()
if ((${#named[@]} > 0)); then
  while IFS= read -r suite; do
    [[ -f tests/browser/$suite.spec.ts ]] || {
      echo "evidence-round: no suite $suite in tests/browser" >&2
      exit 2
    }
    suites+=("tests/browser/$suite.spec.ts")
  done < <(printf '%s\n' "${named[@]}" "${SHARED[@]}" | sed 's|.*/||; s|\.spec\.ts$||' | LC_ALL=C sort -u)
fi
reviews=$(realpath -m "$out/../../reviews")
runs=$(dirname "$out")
# A report is named by its range of commits; the brief the reviewers were given is not one.
if [[ -z $reviewed ]]; then
  bases=$(find "$reviews" -maxdepth 1 -name '*.md' ! -name '*brief*' -printf '%f\n' 2>/dev/null |
    sed -nE 's/^([0-9a-f]{7,})(\.\.|-)[0-9a-f]{7,}.*/\1/p' | sort -u)
  if [[ -z $bases ]]; then
    echo "evidence-round: no /code-review report in $reviews: review and fix first, or pass --before-review" >&2
    exit 2
  fi
  for base in $bases; do
    changed=$(git diff --name-only --diff-filter=d "$base" HEAD -- 'tests/browser/*.spec.ts') || exit 2
    for file in $changed; do
      suite=$(basename "$file" .spec.ts)
      [[ -f $runs/whole/$suite-$(git rev-parse "HEAD:$file").txt ]] || {
        echo "evidence-round: $suite changed and has not passed whole as it stands: scripts/whole-suites.sh $runs $base" >&2
        exit 2
      }
    done
  done
fi
served_and_clean() {
  local served
  head=$(git rev-parse HEAD) || exit 2
  served=$(git -C "$HOME/dev/songhealth-quadlet" rev-parse HEAD) || exit 2
  if [[ $head != "$served" ]]; then
    echo "evidence-round: HEAD is $head and the runtime serves $served: promote HEAD first" >&2
    exit 2
  fi
  if [[ -n $(git status --porcelain) ]]; then
    echo "evidence-round: the worktree has changes the runtime does not serve: commit them first" >&2
    exit 2
  fi
}
served_and_clean
need=${EVIDENCE_ROUND_MIN_MIB:-6000}
if [[ ! $need =~ ^[1-9][0-9]*$ ]]; then
  echo "evidence-round: EVIDENCE_ROUND_MIN_MIB is a whole number of MiB" >&2
  exit 2
fi
: >>"$out/room.txt" || exit 2
tries=0
while :; do
  available=$(awk '/^MemAvailable:/ {print int($2 / 1024)}' /proc/meminfo)
  printf '%s %s MiB available, %s needed\n' "$(LC_ALL=C date -u +%FT%TZ)" "$available" "$need" \
    >>"$out/room.txt"
  ((available >= need)) && break
  if [[ -z $wait ]]; then
    echo "evidence-round: $available MiB of memory available, $need needed: pass --wait, or run it later" >&2
    exit 3
  fi
  if ((tries == 90)); then
    echo "evidence-round: under $need MiB of memory available for 45 minutes: $out/room.txt" >&2
    exit 3
  fi
  tries=$((tries + 1))
  sleep 30
done
# A wait can outlast a promotion or an edit.
((tries == 0)) || served_and_clean
# Chromium keeps its shared memory in the temp folder, and /tmp is a tmpfs with a quota for each
# user: at Release 1.2.2 a suite's pages crashed there while `df` still showed space. /var/tmp is on
# disk.
TMPDIR=$(mktemp -d /var/tmp/evidence-round-XXXXXX) || exit 2
export TMPDIR
trap 'rm -rf "$TMPDIR"' EXIT
# The suites named that have not passed whole at this commit; `counted` are those that have.
left=() counted=()
for file in "${suites[@]}"; do
  suite=$(basename "$file" .spec.ts)
  passed=$runs/whole/$suite-$(git rev-parse "HEAD:$file").txt
  if grep -qxF "whole-suites: passed at $head" "$passed" 2>/dev/null; then
    counted+=("$passed")
  else
    left+=("$file")
  fi
done
failed=0
run() {
  local name=$1 start=$SECONDS status=0
  shift
  "$@" >"$out/$name.txt" 2>&1 || status=$?
  printf '%s: exit %d (%d s) %s\n' "$name" "$status" "$((SECONDS - start))" "$out/$name.txt"
  ((status == 0)) || failed=1
}
printf 'evidence-round: %s, %s\n' "$head" "$(LC_ALL=C date -u +%FT%TZ)"
uptime
free -m | sed -n 2,3p
ps -eo pcpu,comm --sort=-pcpu | head -6
# Each step keeps what Playwright left of a failed case, its page's picture and text, in the round.
for file in "${counted[@]}"; do
  printf 'whole at this commit: %s %s\n' \
    "$(grep -E '^ +[0-9]+ passed' "$file" | grep -oE '[0-9]+ passed' | tail -1)" "$file"
done
if ((${#left[@]} || !${#suites[@]})); then
  PLAYWRIGHT_OUTPUT_DIR=$out/browser-failed \
    run browser scripts/dev-runtime-env.sh npm run test:browser ${left[@]:+-- "${left[@]}"}
fi
PLAYWRIGHT_OUTPUT_DIR=$out/public-reads-failed \
  run public-reads scripts/dev-runtime-env.sh node tests/browser/run-cms-public-reads.mjs
run verify scripts/dev-runtime-verify.sh
run residue scripts/dev-runtime-residue.sh
grep -E '^ +[0-9]+ (passed|failed|flaky|skipped|did not run)|^host load' \
  "$out/browser.txt" "$out/public-reads.txt" 2>/dev/null | sed "s|^$out/||"
grep -hE '^(VERIFY|RESIDUE): ' "$out/verify.txt" "$out/residue.txt"
printf 'ended %s\n' "$(LC_ALL=C date -u +%FT%TZ)"
exit "$failed"
