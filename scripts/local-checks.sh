#!/usr/bin/env bash
# The checks CI's job `checks` runs (.github/workflows/checks.yml), on the workstation, each with
# its time and its whole output in a file, for a ticket's evidence log (#600 retro: eight tickets
# had each written their own).
#   scripts/local-checks.sh <out-dir>
# Typecheck comes first and its failure stops the run, since the others then fail for the same
# reason. Every other check runs whatever the one before it did. Exits 1 when any check failed, and
# 2 before the first on another Node than package.json pins (scripts/check-node.sh, #684 retro). A
# fresh worktree runs `npm ci` and `npm run build:check` once before it: the build writes the types
# that typecheck reads.
set -uo pipefail
out=${1:?usage: scripts/local-checks.sh <out-dir>}
mkdir -p "$out"
out=$(cd "$out" && pwd)
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 2
scripts/check-node.sh || exit 2
failed=0
run() {
  local name=$1 start=$SECONDS status=0
  shift
  "$@" >"$out/$name.txt" 2>&1 || status=$?
  printf '%s: exit %d (%d s) %s\n' "$name" "$status" "$((SECONDS - start))" "$out/$name.txt"
  ((status == 0)) || failed=1
  return "$status"
}
printf 'local-checks: %s, %d changed paths, %s\n' "$(git rev-parse HEAD)" \
  "$(git status --porcelain | wc -l)" "$(LC_ALL=C date -u +%FT%TZ)"
run typecheck npm run typecheck || exit 1
run lint npm run lint
run check-setup node scripts/check-setup.ts
# CI reads the pull request's commits (#617); here, those the branch holds beyond origin/main.
run secret-scan node scripts/secret-scan.ts --commits origin/main..HEAD
run build-check npm run build:check
run test-node npm run test:node
run harness-self-test tests/operations/verify-foundation.sh --self-test
run feedback-self-test bash scripts/host/feedback-setup.sh --self-test
run format-check npm run format:check
run knip npm run knip
run jscpd npm run jscpd
run lint-shell npm run lint:shell
grep -hE '^ℹ (pass|fail|skipped) ' "$out/test-node.txt"
exit "$failed"
