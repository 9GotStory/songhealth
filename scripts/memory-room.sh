# shellcheck shell=bash
# Room in the workstation's memory for a browser suite, for scripts/evidence-round.sh and
# scripts/whole-suites.sh to source: Claude Code stops a background command when the memory runs
# low, and a suite stopped part-way leaves its content behind (#682 retro: 4006 MiB were available
# two minutes after a round was stopped, and the next ran through from 9205 MiB; #698 retro: the
# whole suites, which did not wait, were stopped too).
#
#   memory_room <name> <room file> [once]
#
# It returns once MemAvailable reaches the bar, 6000 MiB or EVIDENCE_ROUND_MIN_MIB, reading it every
# 30 s for 45 minutes at most, and sets `waited` when the first reading was under it. With `once` it
# reads it one time. Each reading is a line of <room file>. It exits 3 when there is no room, with
# <name> before its message, and 2 on a bar that is not a number.
memory_room() {
  local need=${EVIDENCE_ROUND_MIN_MIB:-6000} tries=0 available
  waited=
  if [[ ! $need =~ ^[1-9][0-9]*$ ]]; then
    echo "$1: EVIDENCE_ROUND_MIN_MIB is a whole number of MiB" >&2
    exit 2
  fi
  : >>"$2" || exit 2
  while :; do
    available=$(awk '/^MemAvailable:/ {print int($2 / 1024)}' /proc/meminfo)
    printf '%s %s MiB available, %s needed\n' "$(LC_ALL=C date -u +%FT%TZ)" "$available" "$need" \
      >>"$2"
    ((available >= need)) && return
    if [[ ${3:-} == once ]]; then
      echo "$1: $available MiB of memory available, $need needed: pass --wait, or run it later" >&2
      exit 3
    fi
    if ((tries == 90)); then
      echo "$1: under $need MiB of memory available for 45 minutes: $2" >&2
      exit 3
    fi
    tries=$((tries + 1))
    # shellcheck disable=SC2034 # read by the script that sources this
    waited=1
    sleep 30
  done
}
