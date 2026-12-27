#!/usr/bin/env bash
# The browser suites a ticket changed, each run whole, before /code-review (#696 retro: three cases
# passed by themselves and failed first in the evidence round, two of them on what an earlier case
# of the same file had left).
#   scripts/whole-suites.sh <runs-dir> <base>
# <runs-dir> is the ticket's own (.tmp/<ticket>/runs) and <base> what its branch started from. A
# suite that passes leaves <runs-dir>/whole/<suite>-<blob>.txt, where <blob> is the suite file as it
# ran, committed or not, and scripts/evidence-round.sh looks for that file: a suite changed after
# its run, such as by a review's fix, runs again. One that has passed as it stands is not run
# again. Exits 1 when a suite failed; its output is <suite>-failed.txt.
set -uo pipefail
[[ $# -eq 2 ]] || {
  echo "usage: scripts/whole-suites.sh <runs-dir> <base>" >&2
  exit 2
}
mkdir -p "$1/whole" || exit 2
out=$(cd "$1/whole" && pwd)
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2
changed=$(git diff --name-only --diff-filter=d "$2" -- 'tests/browser/*.spec.ts') || exit 2
failed=0
while IFS= read -r file; do
  [[ -n $file ]] || continue
  suite=$(basename "$file" .spec.ts)
  passed=$out/$suite-$(git hash-object "$file").txt
  if [[ -f $passed ]]; then
    echo "$suite: passed as it stands, $passed"
    continue
  fi
  if PLAYWRIGHT_OUTPUT_DIR=$out/$suite-failed scripts/dev-runtime-env.sh \
    npm run test:browser -- "$file" >"$out/$suite-failed.txt" 2>&1 </dev/null; then
    mv "$out/$suite-failed.txt" "$passed"
    echo "$suite: passed, $passed"
  else
    echo "$suite: failed, $out/$suite-failed.txt"
    failed=1
  fi
done <<<"$changed"
exit "$failed"
