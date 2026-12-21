#!/usr/bin/env bash
# ShellCheck for the repository's shell scripts, on a digest-pinned ShellCheck 0.11.0 image so that
# CI (docker) and the workstation (podman) run the same version. The container gets no network and
# a read-only view of the repository, and --init a first process that ends ShellCheck on SIGTERM,
# which an interrupted commit sends (#636). The files are every tracked `*.sh` and commit hook, so
# a new script is read from its first commit; a shell script of another name is added to the
# pattern. The accepted Feature 002 evidence scripts stay out: they are the record of a run
# (#476 comment 7756316917).
#   npm run lint:shell
set -euo pipefail
IMAGE=docker.io/koalaman/shellcheck:v0.11.0@sha256:61862eba1fcf09a484ebcc6feea46f1782532571a34ed51fedf90dd25f925a8d
cd "$(dirname "${BASH_SOURCE[0]}")/.."
engine=$(command -v podman || command -v docker) || { echo "lint-shell: needs podman or docker" >&2; exit 2; }
mapfile -t files < <(git ls-files -- '*.sh' '.githooks/*' ':!specs/002-cms-content-model/evidence/')
((${#files[@]} > 0)) || { echo "lint-shell: git lists no shell script" >&2; exit 2; }
# One check of its own first. The host scripts run on Ubuntu 26.04, whose uutils `install`
# 0.10.0 cannot read a pipe through /dev/stdin, so they copy a temporary file instead, as
# scripts/rehearsal/stand-in.sh `install_stdin` does (#462 retro: #460's host.env line failed
# there).
if found=$(grep -nE '^[^#]*\binstall\b.*/dev/stdin' "${files[@]}"); then
  printf 'lint-shell: these lines feed /dev/stdin to install, which reads no pipe on Ubuntu 26.04;\n' >&2
  printf 'copy a temporary file, as stand-in.sh install_stdin does:\n%s\n' "$found" >&2
  exit 1
fi
exec "$engine" run --rm --init --network none --security-opt label=disable -v "$PWD:/mnt:ro" -w /mnt \
  "$IMAGE" -x "${files[@]}"
