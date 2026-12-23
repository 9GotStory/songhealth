#!/usr/bin/env bash
# A ticket's evidence round on the development runtime: the full browser suite, the public-read
# suite, verify and residue, each with its time and its whole output in a file, for the ticket's
# evidence log (#653 retro: fourteen tickets and Releases had each written their own).
#   scripts/evidence-round.sh <out-dir>
# Run it from the ticket's worktree once scripts/dev-runtime-update.sh has promoted its HEAD, and
# commit nothing there until it ends: the public-read suite compares HEAD with the served commit. It
# refuses a HEAD the runtime does not serve, and a worktree with changes, before the long suite
# starts. Every step runs whatever the one before it did. Exits 1 when any step failed.
set -uo pipefail
out=${1:?usage: scripts/evidence-round.sh <out-dir>}
mkdir -p "$out" || exit 2
out=$(cd "$out" && pwd)
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2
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
# Chromium keeps its shared memory in the temp folder, and /tmp is a tmpfs with a quota for each
# user: at Release 1.2.2 a suite's pages crashed there while `df` still showed space. /var/tmp is on
# disk.
TMPDIR=$(mktemp -d /var/tmp/evidence-round-XXXXXX) || exit 2
export TMPDIR
trap 'rm -rf "$TMPDIR"' EXIT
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
ps -eo pcpu,comm --sort=-pcpu | head -6
run browser scripts/dev-runtime-env.sh npm run test:browser
run public-reads scripts/dev-runtime-env.sh node tests/browser/run-cms-public-reads.mjs
run verify scripts/dev-runtime-verify.sh
run residue scripts/dev-runtime-residue.sh
grep -E '^ +[0-9]+ (passed|failed|flaky|skipped|did not run)|^host load' \
  "$out/browser.txt" "$out/public-reads.txt" | sed "s|^$out/||"
grep -hE '^(VERIFY|RESIDUE): ' "$out/verify.txt" "$out/residue.txt"
printf 'ended %s\n' "$(LC_ALL=C date -u +%FT%TZ)"
exit "$failed"
