#!/usr/bin/env bash
# Songhealth toolchain check (#65 retro): exit 1 while the running Node is not the version
# package.json engines pins, to the patch: 26.15.1 fixed a critical fault 26.15.0 had (#661). The
# pre-commit hook and scripts/dev-runtime-env.sh run it first, so neither a commit's checks nor any
# runtime evidence runs on another Node.
#   scripts/check-node.sh
set -euo pipefail
package=$(dirname "${BASH_SOURCE[0]}")/../package.json
pinned=$(node -p 'require(process.argv[1]).engines.node' "$(realpath "$package")")
running=$(node -p 'process.versions.node')
if [[ $running != "$pinned" ]]; then
  echo "check-node: running Node $running, and package.json engines pins $pinned: run the command as fnm exec <command>, which reads the pin, or switch to Node $pinned" >&2
  exit 1
fi
