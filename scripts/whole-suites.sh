#!/usr/bin/env bash
# The browser suites a ticket changed, and public-demo-dataset, which opens every list, each run
# whole, before /code-review (#696 retro: three cases passed by themselves and failed first in the
# evidence round, two of them on what an earlier case of the same file had left).
#   scripts/whole-suites.sh <runs-dir> <base>
# <runs-dir> is the ticket's own (.tmp/<ticket>/runs) and <base> what its branch started from. A
# suite that passes leaves <runs-dir>/whole/<suite>-<blob>.txt, where <blob> is the suite file as it
# ran, committed or not, and scripts/evidence-round.sh looks for that file: a suite changed after
# its run, such as by a review's fix, runs again. One that has passed as it stands is not run
# again. A suite's output is <suite>-running.txt while it runs (#707 retro: one still running was
# read as failed). Exits 1 when a suite failed; its output is then <suite>-failed.txt. Exits 2
# before the first on another Node than package.json pins (scripts/check-node.sh; #705 retro: each
# read "failed").
# A run of a clean worktree whose HEAD the runtime serves ends its file with that commit, and
# scripts/evidence-round.sh does not run the suite again at the same commit (#697 retro: three
# suites had passed whole in 20 minutes and ran again in the round that followed).
# public-demo-dataset runs whether or not the ticket changed it, and again at each commit (#698
# retro: a hero's card broke it, and it first failed in the evidence round). Each suite waits for
# room in the memory (scripts/memory-room.sh), with the readings in <runs-dir>/whole/room.txt.
set -uo pipefail
[[ $# -eq 2 ]] || {
  echo "usage: scripts/whole-suites.sh <runs-dir> <base>" >&2
  exit 2
}
mkdir -p "$1/whole" || exit 2
out=$(cd "$1/whole" && pwd)
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2
scripts/check-node.sh || exit 2
# shellcheck source=scripts/memory-room.sh
source scripts/memory-room.sh || exit 2
changed=$(git diff --name-only --diff-filter=d "$2" -- 'tests/browser/*.spec.ts') || exit 2
# It opens every list and an entry from each, so a page can break it while the suite stays the same.
opens_all=public-demo-dataset
changed=$(printf '%s\n' "$changed" "tests/browser/$opens_all.spec.ts" | LC_ALL=C sort -u)
# The commit both the worktree and the runtime are at, or nothing.
at_commit() {
  local head
  head=$(git rev-parse HEAD)
  [[ -z $(git status --porcelain) ]] || return 0
  [[ $head == "$(git -C "$HOME/dev/songhealth-quadlet" rev-parse HEAD 2>/dev/null)" ]] || return 0
  echo "$head"
}
failed=0
while IFS= read -r file; do
  [[ -n $file ]] || continue
  suite=$(basename "$file" .spec.ts)
  passed=$out/$suite-$(git hash-object "$file").txt
  running=$out/$suite-running.txt
  before=$(at_commit)
  if [[ $suite == "$opens_all" ]]; then
    if [[ -n $before ]] && grep -qxF "whole-suites: passed at $before" "$passed" 2>/dev/null; then
      echo "$suite: passed at this commit, $passed"
      continue
    fi
  elif [[ -f $passed ]]; then
    echo "$suite: passed as it stands, $passed"
    continue
  fi
  memory_room whole-suites "$out/room.txt"
  rm -f "$out/$suite-failed.txt"
  if PLAYWRIGHT_OUTPUT_DIR=$out/$suite-failed scripts/dev-runtime-env.sh \
    npm run test:browser -- "$file" >"$running" 2>&1 </dev/null; then
    if [[ -n $before && $before == "$(at_commit)" ]]; then
      printf '\nwhole-suites: passed at %s\n' "$before" >>"$running"
    fi
    mv "$running" "$passed"
    echo "$suite: passed, $passed"
  else
    mv "$running" "$out/$suite-failed.txt"
    echo "$suite: failed, $out/$suite-failed.txt"
    failed=1
  fi
done <<<"$changed"
exit "$failed"
