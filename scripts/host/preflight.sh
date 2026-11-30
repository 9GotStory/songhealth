#!/usr/bin/env bash
# Songhealth's host preflight (Feature 016, #466; Product Owner, #466 comment 7266817519): reads an
# Ubuntu Server 26.04 host against production-host-contract.md and changes nothing. It runs without
# sudo and refuses root; it writes no file, and its test of `stat` reads paths every such host
# already has. The run with --account tries `sudo -n true`, which sudo logs as a refused attempt.
# It prints one PASS or FAIL line an item and no address, no path of the host's and no snippet's
# contents, and exits 1 when any item fails, 2 on a wrong argument or when run as root.
#
#   bash preflight.sh --caddy-sites-dir <directory the host's Caddyfile imports> \
#     [--caddyfile <the host's Caddyfile; default /etc/caddy/Caddyfile>] [--account]
#
# Run it twice (production-foundation.md §4.7):
#   1. before root-setup.sh, by the Operator, from any account: the host's own part (the system,
#      Podman, the packages, Caddy, its include of Songhealth's site and the three snippets, the
#      access log, `stat`, swap and memory). A package root-setup.sh step 1 installs may be missing.
#   2. with --account, as the Deployment account, once root-setup.sh step 4 has authorized Claude
#      Code's key and before its step 6 installs the site file: the same, every package installed,
#      and what only that account shows: no sudo, its subordinate ranges, lingering, its limits and
#      the access log readable by it.
set -euo pipefail
# Byte order: Caddy 2.11.9 caddyconfig/caddyfile/parse.go expands an import with Go's filepath.Glob,
# which reads each folder's names sorted (path/filepath/match.go, read at go1.25.0); the guard's
# `stat` runs under it too.
export LC_ALL=C

# What root-setup.sh step 1 installs (contract §2), and the Podman version the units were started
# on (Ubuntu 26.04's, #456): another one passes with a note, since contract §2 asks Podman from the
# distribution, where it comes from is not read here, and an upgrade is announced before it is
# applied and the T016 harness runs again (§2 Recovery).
PACKAGES=(podman uidmap passt catatonit dbus-user-session aardvark-dns nftables)
PODMAN_SERIES=5.7
# A floor, not a size: the startup build's own peak (contract §6: 2,093 to 2,164 MiB on the
# workstation). A memory limit under it cannot hold the start; the contract asks room for the
# database, the server and the build together, which this floor does not measure.
BUILD_PEAK_MIB=2164
# The Product Owner's 2 GB swap file (#464 comment 7264677850, contract §6). The window, 10 % either
# side of 2 GiB, is #466's reading of "2 GB"; a larger file fails, as the choice was 2 GB.
SWAP_MIN_KIB=1887437 SWAP_MAX_KIB=2306867

usage() { sed -n '2,/^set -euo/p' "$0" | sed '$d'; exit 2; }
caddyfile=/etc/caddy/Caddyfile sites_dir='' account=false
while (($#)); do
  case $1 in
    --caddy-sites-dir) (($# >= 2)) || usage; sites_dir=$2; shift 2 ;;
    --caddyfile) (($# >= 2)) || usage; caddyfile=$2; shift 2 ;;
    --account) account=true; shift ;;
    *) usage ;;
  esac
done
[[ -n $sites_dir ]] || usage
[[ $(id -u) != 0 ]] || { echo "preflight: runs without sudo; run it as an account, not root" >&2; exit 2; }
sites_dir=$(realpath -m -- "$sites_dir")

failed=0 passed=0
pass() { printf 'PASS %s: %s\n' "$1" "$2"; passed=$((passed + 1)); }
fail() { printf 'FAIL %s: %s\n' "$1" "$2"; failed=$((failed + 1)); }

# --- the system ---------------------------------------------------------------------------------
# shellcheck source=/dev/null
. /etc/os-release
cpus=$(nproc)
model=$(sed -n '/^model name/{s/^model name[[:space:]]*: //;p;q}' /proc/cpuinfo)
mem_mib=$(($(sed -n 's/^MemTotal: *\([0-9]*\) kB/\1/p' /proc/meminfo) / 1024))
system="${PRETTY_NAME:-unknown}, kernel $(uname -r), $(uname -m), $cpus vCPU (${model:-model unknown}), $mem_mib MiB"
if [[ ${ID:-} == ubuntu && ${VERSION_ID:-} == 26.04 && $(uname -m) == x86_64 ]]; then
  pass system "$system"
else
  fail system "$system; Songhealth's scripts are written for Ubuntu 26.04 on x86_64"
fi

# --- Podman and the packages (contract §2) ------------------------------------------------------
installed() { [[ $(dpkg-query -W -f='${Status}' "$1" 2>/dev/null) == "install ok installed" ]]; }
if installed podman; then
  podman_version=$(podman --version 2>/dev/null | awk '{print $3}') || podman_version=''
  where="installed"
else
  podman_version=$(apt-cache policy podman 2>/dev/null | sed -n 's/^ *Candidate: //p') || podman_version=''
  where="the archive's candidate, not installed"
fi
if [[ $account == true && $where != installed ]]; then
  fail podman "not installed; root-setup.sh step 1 installs it"
elif [[ $where == installed && -z $podman_version ]]; then
  fail podman "installed, but \`podman --version\` answers nothing from this account"
elif [[ -z ${podman_version:-} || $podman_version == "(none)" ]]; then
  pass podman "not installed and no candidate in apt's lists yet; root-setup.sh step 1 updates them and installs it, and the run with --account reads the version"
elif [[ $podman_version =~ ^([0-9]+:)?${PODMAN_SERIES//./\\.}\. ]]; then
  pass podman "$podman_version ($where)"
else
  pass podman "$podman_version ($where): not the $PODMAN_SERIES the units were started on (#456), and where it comes from is not read; contract §2 asks Podman from the distribution, announced to Songhealth before an upgrade, and the T016 harness runs again (§2 Recovery)"
fi

have=() missing=()
for package in "${PACKAGES[@]}"; do
  if installed "$package"; then have+=("$package"); else missing+=("$package"); fi
done
# Podman's init, which the application unit runs, and the Quadlet generator (contract §2).
if installed podman; then
  for path in /usr/libexec/podman/catatonit /usr/libexec/podman/quadlet; do
    if [[ ! -x $path ]]; then missing+=("$path"); fi
  done
fi
if ((${#missing[@]} == 0)); then
  pass packages "installed: ${have[*]}"
elif [[ $account == false ]]; then
  pass packages "installed: ${have[*]:-none}; root-setup.sh step 1 installs: ${missing[*]}"
else
  fail packages "missing: ${missing[*]}; root-setup.sh step 1 installs them"
fi

# --- Caddy, its include of Songhealth's site and the snippets (contract §1, §5) -----------------
# Known only while caddy.service runs. An empty User= is root: for a system service "the default is
# "root"" (systemd.exec(5) User=, read at systemd 262).
caddy_user=''
if command -v caddy >/dev/null && [[ $(systemctl is-active caddy.service 2>/dev/null) == active ]]; then
  caddy_user=$(systemctl show caddy.service --property=User --value 2>/dev/null)
  caddy_user=${caddy_user:-root}
  pass caddy "$(caddy version | awk '{print $1}'), active, running as $caddy_user"
else
  fail caddy "no active caddy.service; Caddy runs at the host's level for every system (contract §1)"
fi

SNIPPETS=(songhealth_private songhealth_tls songhealth_log)
snippet_line='^[[:space:]]*\((songhealth_private|songhealth_tls|songhealth_log)\)[[:space:]]*\{'
declare -A defined_in=()
include_line=''
scan_snippets() { # <file>: the snippets it defines, by the file that defines them
  local name
  [[ -f $1 && -r $1 ]] || return 0
  while IFS= read -r name; do
    defined_in[$name]=$1
  done < <(grep -oE "$snippet_line" "$1" | grep -oE 'songhealth_[a-z]+')
}
if [[ ! -r $caddyfile ]]; then
  fail include "the Caddyfile given cannot be read from this account"
else
  # Caddy 2.11.9 caddyconfig/caddyfile/parse.go (doImport), also read with `caddy adapt` on the
  # rehearsal machine (#466): an import of a name no snippet defined yet is read as a file, "File to
  # import not found", so each snippet comes before the import of the sites directory, in the
  # Caddyfile itself or in a file imported earlier; the files one import matches are read in
  # filepath.Glob's order, whose `*` never matches a "/". So the include is an import of the
  # directory root-setup.sh installs into ("the directory the host's Caddyfile imports") whose last
  # part matches songhealth.caddy, and a file that import reads first may define the snippets. A
  # wildcard in a folder of the pattern, which Caddy also reads, fails this item.
  number=0 caddy_dir=$(dirname "$caddyfile")
  while IFS= read -r line || [[ -n $line ]]; do
    number=$((number + 1))
    if [[ $line =~ $snippet_line ]]; then
      defined_in[${BASH_REMATCH[1]}]=$caddyfile
    elif [[ $line =~ ^[[:space:]]*import[[:space:]]+([^[:space:]]+) ]]; then
      pattern=${BASH_REMATCH[1]}
      [[ $pattern == /* ]] || pattern=$caddy_dir/$pattern
      last=$(basename "$pattern")
      # shellcheck disable=SC2053 # the import's last part is matched as the glob it is
      if [[ $(realpath -m -- "$(dirname "$pattern")") == "$sites_dir" && songhealth.caddy == $last ]]; then
        include_line=$number
      fi
      # shellcheck disable=SC2086 # expanded as a glob, as Caddy expands an import
      for imported in $pattern; do
        [[ -z $include_line || $(basename "$imported") < songhealth.caddy ]] || continue
        scan_snippets "$imported"
      done
      [[ -z $include_line ]] || break
    fi
  done <"$caddyfile"
  if [[ -n $include_line ]]; then
    pass include "the Caddyfile imports the sites directory's songhealth.caddy (line $include_line)"
  else
    fail include "no import line of the Caddyfile covers songhealth.caddy in the sites directory given"
  fi
fi

absent=()
for name in "${SNIPPETS[@]}"; do [[ -n ${defined_in[$name]:-} ]] || absent+=("$name"); done
if [[ -z $include_line ]]; then
  fail snippets "not read: they must be defined before the include, which was not found"
elif ((${#absent[@]} == 0)); then
  pass snippets "${SNIPPETS[*]} defined before the include"
else
  fail snippets "not defined before the include: ${absent[*]}"
fi

# The file songhealth_log names (contract §5): there, owned by Caddy's user, before the host's
# configuration is first validated or reloaded (#462). Its folder may be closed to the account the
# first run comes from; the run with --account reads it again.
log=''
if [[ -n ${defined_in[songhealth_log]:-} ]]; then
  log=$(awk '
    !inside && /^[[:space:]]*\(songhealth_log\)[[:space:]]*\{/ { inside = 1 }
    inside {
      line = $0; depth += gsub(/\{/, "", line); depth -= gsub(/\}/, "", line)
      if ($1 == "output" && $2 == "file") { gsub(/"/, "", $3); print $3; exit }
      if (depth <= 0) exit
    }' "${defined_in[songhealth_log]}")
fi
log_dir='' reach=''
if [[ -n $log ]]; then
  # The nearest folder on the log's path this account can see: the log's own, or the one that
  # closes or lacks it.
  log_dir=$(dirname "$log") reach=$log_dir
  until [[ -e $reach ]]; do reach=$(dirname "$reach"); done
fi
if [[ -z ${defined_in[songhealth_log]:-} ]]; then
  fail log "not read: songhealth_log is not defined before the include"
elif [[ -z $log ]]; then
  fail log "no \`output file\` found in songhealth_log"
elif [[ ! -x $reach ]]; then
  if [[ $account == true ]]; then
    fail log "the file songhealth_log names cannot be seen from this account (its folder is closed to it); contract §5 has it readable by the account"
  else
    fail log "the file songhealth_log names cannot be seen from this account (its folder is closed to it); the run with --account reads it"
  fi
elif [[ $reach != "$log_dir" ]]; then
  fail log "the folder of the file songhealth_log names does not exist; the host creates both, the file owned by Caddy's user, before the first validate or reload (contract §5)"
elif [[ ! -f $log ]]; then
  fail log "the file songhealth_log names does not exist; the host creates it, owned by Caddy's user, before the first validate or reload (contract §5)"
elif [[ -z $caddy_user ]]; then
  fail log "not read: Caddy's user is known only while caddy.service runs"
elif [[ $(stat -c %U "$log") != "$caddy_user" ]]; then
  fail log "the file songhealth_log names is owned by $(stat -c %U "$log"), not Caddy's user $caddy_user (contract §5)"
elif [[ $account == true && ! -r $log ]]; then
  fail log "owned by Caddy's user, but this account cannot read it (contract §5)"
elif [[ $account == true ]]; then
  pass log "the file songhealth_log names exists, owned by Caddy's user, readable by this account"
else
  pass log "the file songhealth_log names exists, owned by Caddy's user"
fi

# --- stat (contract §2): the database unit's guard reads `LC_ALL=C /usr/bin/stat -c "%F %s"` ----
stat_record() { # <program> <path>: the record, then the exit status, as the guard would see them
  local out status=0
  out=$(LC_ALL=C "$1" -c '%F %s' -- "$2" 2>/dev/null) || status=$?
  printf '%s|exit %s' "$out" "$status"
}
cases=(
  "/|^directory [0-9]+[|]exit 0$"
  "/usr/lib/os-release|^regular file [1-9][0-9]*[|]exit 0$"
  "/bin|^symbolic link [0-9]+[|]exit 0$"
  "/proc/version|^regular empty file 0[|]exit 0$"
  "/songhealth-preflight-missing|^[|]exit [1-9][0-9]*$"
)
stat_wrong=() gnu_differs=()
for each in "${cases[@]}"; do
  path=${each%%|*} expected=${each#*|}
  record=$(stat_record /usr/bin/stat "$path")
  [[ $record =~ $expected ]] || stat_wrong+=("$path: '${record%|*}' (${record##*|})")
  if [[ -x /usr/bin/gnustat ]] && [[ $(stat_record /usr/bin/gnustat "$path") != "$record" ]]; then
    gnu_differs+=("$path")
  fi
done
version=$(/usr/bin/stat --version | sed -n 1p)
compared=$([[ -x /usr/bin/gnustat ]] && echo "the same records as /usr/bin/gnustat" || echo "no /usr/bin/gnustat to compare with")
if ((${#stat_wrong[@]} == 0 && ${#gnu_differs[@]} == 0)); then
  pass stat "$version: a directory, a file, an empty file, a symbolic link and a missing path read as the guard expects; $compared"
else
  fail stat "$version: ${stat_wrong[*]:-}${gnu_differs[*]:+ differs from gnustat at ${gnu_differs[*]}}"
fi

# --- swap and memory (contract §6) --------------------------------------------------------------
read -r swap_kib swap_used_kib other_kib < <(awk 'NR > 1 { if ($2 == "file") { s += $3; u += $4 } else o += $3 }
  END { printf "%d %d %d\n", s, u, o }' /proc/swaps)
swap="swap file $((swap_kib / 1024)) MiB, $((swap_used_kib / 1024)) MiB in use"
((other_kib == 0)) || swap+=", other swap $((other_kib / 1024)) MiB"
if ((swap_kib >= SWAP_MIN_KIB && swap_kib <= SWAP_MAX_KIB)); then
  pass swap "$swap"
else
  fail swap "$swap; the Product Owner chose a 2 GB swap file, never counted as memory (contract §6)"
fi
overcommit=$(</proc/sys/vm/overcommit_memory) swappiness=$(</proc/sys/vm/swappiness)
hugepages=$(</proc/sys/vm/nr_hugepages)
vm="vm.nr_hugepages $hugepages, vm.overcommit_memory $overcommit, vm.swappiness $swappiness"
if ((hugepages == 0)); then
  pass memory "$vm"
else
  fail memory "$vm; PostgreSQL keeps huge_pages=try with none reserved (#464 comment 7264677850)"
fi

# --- the Deployment account, as itself (contract §2, §6) ----------------------------------------
if [[ $account == true ]]; then
  user=$(id -un) uid=$(id -u)
  sudo_groups=$(id -nG | tr ' ' '\n' | grep -xE 'sudo|admin|wheel' | paste -sd ' ' -) || sudo_groups=''
  if [[ -n $sudo_groups ]]; then
    fail sudo "in group $sudo_groups; the Deployment account has no sudo"
  elif sudo -n true 2>/dev/null; then
    fail sudo "sudo -n true ran; the Deployment account has no sudo"
  else
    pass sudo "in no sudo group, and sudo -n true is refused"
  fi

  count() { awk -F: -v u="$user" '$1 == u { n += $3 } END { print n + 0 }' "$1"; }
  uids=$(count /etc/subuid) gids=$(count /etc/subgid)
  if ((uids > 0 && gids > 0)); then
    pass ranges "$uids subordinate UIDs and $gids GIDs"
  else
    fail ranges "$uids subordinate UIDs and $gids GIDs; root-setup.sh step 2 needs a range of each"
  fi

  linger=$(loginctl show-user "$user" --property=Linger --value 2>/dev/null || true)
  if [[ $linger == yes && -S /run/user/$uid/bus ]]; then
    pass linger "on, and the user manager runs"
  else
    fail linger "Linger=${linger:-unknown}$([[ -S /run/user/$uid/bus ]] || echo ', no user manager'); its units would not run without a login"
  fi

  limits='' low=''
  for unit in user.slice "user-$uid.slice" "user@$uid.service"; do
    values=$(systemctl show "$unit" --property=MemoryMax,MemoryHigh,CPUQuotaPerSecUSec,TasksMax 2>/dev/null |
      tr '\n' ' ')
    limits+="$unit: ${values% }; "
    for key in MemoryMax MemoryHigh; do
      value=$(sed -n "s/.*$key=\([0-9][0-9]*\).*/\1/p" <<<"$values")
      if [[ -n $value ]] && ((value / 1048576 < BUILD_PEAK_MIB)); then
        low+=" $unit $key $((value / 1048576)) MiB"
      fi
    done
  done
  if [[ -z $low ]]; then
    pass limits "none under the floor of the startup build's own $BUILD_PEAK_MIB MiB: ${limits%; }"
  else
    fail limits "under the floor of the startup build's own $BUILD_PEAK_MIB MiB:$low (contract §6)"
  fi
fi

printf 'preflight: %d passed, %d failed%s\n' "$passed" "$failed" "$([[ $account == true ]] && echo ', as the Deployment account')"
((failed == 0))
