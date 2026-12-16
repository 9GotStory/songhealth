#!/usr/bin/env bash
#
# Songhealth development PostgreSQL controls (Feature 001, task T005).
#
# Bounded start/stop/status lifecycle for the development PostgreSQL 18.6
# server using rootless Podman only. Node.js/npm/Astro/EmDash tooling stays
# native and is never containerized by this helper. This is development
# parity support, not a production stack (production uses Quadlet).
#
# Configuration comes from the native application inputs documented in
# .env.example. `start` requires PGHOST, PGPORT, PGDATABASE, PGUSER and
# PGPASSWORD in the environment; `stop` and `status` only inspect or stop
# the known container and need no secrets, so they must not be given any.
# Supply inputs from the environment or the ignored .env file, e.g.:
#
#   set -a; . ./.env; set +a; npm run dev-db:start
#
# PGHOST must be a local loopback host (127.0.0.1, localhost, or ::1): the
# development container is published only on the explicit loopback host
# boundary that matches it, so any non-loopback PGHOST identifies a
# database this helper must not shadow; it is rejected before any resource
# is created or started.
#
# The container publishes PostgreSQL only on that loopback boundary at
# ${PGPORT}. Database files persist in the named volume below. `stop` never
# removes the container or the volume; this helper provides no reset,
# recreate, or delete behavior at all.
#
# Every same-name container — for `start`, `status`, and `stop` alike — is
# first proven to be this helper's resource through a static, secret-free
# contract: the non-secret ownership label set at creation, the pinned
# image digest, the expected named persistent volume, and a single explicit
# loopback PostgreSQL publication. `start` additionally requires the
# requested PG* configuration (including the exact published port and the
# initialization database/user/password) to match. Any mismatch fails
# closed: the container is never started, stopped, reported ready, mutated,
# recreated, or deleted, and mismatches are reported by field/resource
# name only. `status` and `stop` never need credentials.
#
# Exit codes (stable contract for automation; only 0 means success/ready):
#   status   0 ready | 1 starting or unhealthy | 2 stopped | 3 absent
#   start    0 started and ready | 1 not ready within the bounded wait, or
#            the container failed during startup
#   stop     0 stopped (or already stopped/absent) | 1 failed to stop
#   all      4 missing or invalid required PG* input (including a
#            non-loopback PGHOST), or an existing same-name container that
#            does not match this helper's resource contract or the
#            requested configuration (foreign/collision resource)
#            5 environment error (podman missing, rootful session)
#            64 usage error
#
# Secret safety: this script never prints the value of any PG* input or any
# credential-bearing string; errors name the missing or mismatching field
# only.

set -euo pipefail

# Official PostgreSQL 18.6 OCI image, pinned by explicit version and by the
# immutable digest of the upstream multi-arch image index for tag 18.6
# (verified 2026-10-07 against docker.io registry metadata).
readonly IMAGE_REF='docker.io/library/postgres:18.6@sha256:fc973eb97c9fd04bfa1840e0f510719a584ccb3be8debfe6a4144637a9dfe8cf'
readonly CONTAINER_NAME='songhealth-dev-db'
readonly VOLUME_NAME='songhealth-dev-db-data'
# Stable, non-secret ownership marker applied at creation. It lets status
# and stop distinguish this helper's resource from a foreign same-name
# container without any PG* input.
readonly OWNERSHIP_LABEL_KEY='songhealth.dev-db.managed-by'
readonly OWNERSHIP_LABEL_VALUE='songhealth/scripts/dev-db.sh'
# Official PostgreSQL 18 images declare VOLUME /var/lib/postgresql with
# PGDATA=/var/lib/postgresql/18/docker, so the persistent named volume must
# mount the parent directory (mounting the pre-18 /var/lib/postgresql/data
# path would leave the real data directory unpersisted).
readonly PGDATA_MOUNT='/var/lib/postgresql'
readonly CONTAINER_PORT=5432
readonly READY_TIMEOUT_SECONDS=60
readonly POLL_INTERVAL_SECONDS=2
readonly STOP_TIMEOUT_SECONDS=10

readonly EXIT_NOT_READY=1
readonly EXIT_STOPPED=2
readonly EXIT_ABSENT=3
readonly EXIT_CONFIG=4
readonly EXIT_ENV=5
readonly EXIT_USAGE=64

# Set by require_pg_config from the validated PGHOST loopback form:
# PUBLISH_HOST is the podman --publish host address (bracketed for IPv6),
# PUBLISH_HOST_IP is the same address as podman reports it in inspect data.
PUBLISH_HOST=''
PUBLISH_HOST_IP=''

usage() {
	cat <<'EOF'
Usage: scripts/dev-db.sh {start|stop|status}

Bounded lifecycle controls for the Songhealth development PostgreSQL 18.6
server (rootless Podman only; application tooling stays native).

  start    Create (if absent) and start the container, then wait a bounded
           time (60s) for PostgreSQL readiness. Requires the native inputs
           PGHOST, PGPORT, PGDATABASE, PGUSER and PGPASSWORD in the
           environment. PGHOST must be loopback (127.0.0.1, localhost, or
           ::1); PostgreSQL is published only on the matching loopback
           boundary. An existing same-name container is started or accepted
           as ready only if it matches the pinned image, the persistent
           volume, the loopback published port, and the initialization
           user/database/password; any mismatch fails closed without
           mutating the existing resource. Idempotent for matching
           containers; an existing data directory is never reinitialized.
  stop     Stop the container. The container and its persistent data volume
           are kept; nothing is deleted. Idempotent: stopping an already
           stopped or absent container succeeds. A foreign or mismatching
           same-name container is never stopped or otherwise mutated.
  status   Report the state: ready, starting, unhealthy, stopped, or absent.
           Exits 0 only when PostgreSQL is ready. A foreign or mismatching
           same-name container is never reported ready (or at all).

stop and status need no credentials: they verify only the helper-owned
resource identity (ownership label, pinned image, persistent volume,
single loopback publication), never the PG* values.

Provide configuration from the environment or the ignored .env file (see
.env.example), e.g.:  set -a; . ./.env; set +a; npm run dev-db:start

Exit codes:
  status   0 ready | 1 starting or unhealthy | 2 stopped | 3 absent
  start    0 started and ready | 1 not ready within the timeout, or failed
  stop     0 stopped (or nothing to stop) | 1 failed to stop
  all      4 missing or invalid required PG* input (including a
           non-loopback PGHOST), or an existing same-name container that
           does not match this helper's contract or the requested
           configuration (foreign/collision resource; never mutated)
           5 environment error (podman missing or not rootless)
           64 usage error
EOF
}

die() {
	# die <exit-code> <message...>
	local code="$1"
	shift
	printf 'dev-db: %s\n' "$*" >&2
	exit "$code"
}

check_runtime() {
	if ! command -v podman >/dev/null 2>&1; then
		die "$EXIT_ENV" "podman is not available on PATH; install rootless Podman first"
	fi
	if [ "$(id -u)" -eq 0 ]; then
		die "$EXIT_ENV" "refusing to run as root: this helper requires rootless Podman"
	fi
	local rootless
	if ! rootless="$(podman info --format '{{.Host.Security.Rootless}}' 2>/dev/null)"; then
		die "$EXIT_ENV" "podman info failed; check the rootless Podman setup (run 'podman info' for details)"
	fi
	if [ "$rootless" != "true" ]; then
		die "$EXIT_ENV" "podman is operating rootful; this helper requires rootless Podman"
	fi
}

require_pg_config() {
	local missing=()
	local var
	for var in PGHOST PGPORT PGDATABASE PGUSER PGPASSWORD; do
		if [ -z "${!var:-}" ]; then
			missing+=("$var")
		fi
	done
	if [ "${#missing[@]}" -gt 0 ]; then
		printf 'dev-db: missing required input(s): %s\n' "${missing[*]}" >&2
		printf 'dev-db: provide the native PG* inputs in the environment (never committed); see .env.example, e.g. set -a; . ./.env; set +a\n' >&2
		exit "$EXIT_CONFIG"
	fi
	case $PGPORT in
	*[!0-9]*)
		die "$EXIT_CONFIG" "PGPORT must be a TCP port number; the current value is not numeric"
		;;
	esac
	if [ "$PGPORT" -lt 1 ] || [ "$PGPORT" -gt 65535 ]; then
		die "$EXIT_CONFIG" "PGPORT is outside the valid TCP port range 1-65535"
	fi
	# The development container can serve only the loopback boundary it
	# publishes, so accept exactly the supported loopback forms and
	# normalize them to the matching publish address. localhost resolves to
	# both loopback families and libpq falls back to IPv4, so it maps to the
	# IPv4 publish like 127.0.0.1. Anything else is a host this helper would
	# silently shadow; reject it before creating or starting anything.
	case $PGHOST in
	127.0.0.1 | localhost)
		PUBLISH_HOST='127.0.0.1'
		PUBLISH_HOST_IP='127.0.0.1'
		;;
	::1)
		PUBLISH_HOST='[::1]'
		PUBLISH_HOST_IP='::1'
		;;
	*)
		die "$EXIT_CONFIG" "PGHOST must be a local loopback host for the development database (supported forms: 127.0.0.1, localhost, ::1); the current value is not one of them"
		;;
	esac
}

container_state() {
	podman container inspect --format '{{.State.Status}}' "$CONTAINER_NAME" 2>/dev/null || true
}

container_health() {
	podman container inspect --format '{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || true
}

container_exit_code() {
	podman container inspect --format '{{.State.ExitCode}}' "$CONTAINER_NAME" 2>/dev/null || true
}

published_port() {
	podman port "$CONTAINER_NAME" "$CONTAINER_PORT/tcp" 2>/dev/null || true
}

inspect_field() {
	# inspect_field <go-template>
	podman container inspect --format "$1" "$CONTAINER_NAME" 2>/dev/null || true
}

container_ports_spec() {
	# Renders the configured host port mappings, e.g. "5432/tcp=127.0.0.1:5432 ;"
	# shellcheck disable=SC2016 # $p and $b are the Go template's
	inspect_field '{{range $p, $b := .NetworkSettings.Ports}}{{$p}}={{range $b}}{{.HostIP}}:{{.HostPort}} {{end}};{{end}}'
}

container_mounts_spec() {
	# Renders the container mounts, e.g. "volume,songhealth-dev-db-data,/var/lib/postgresql;"
	inspect_field '{{range .Mounts}}{{.Type}},{{.Name}},{{.Destination}};{{end}}'
}

container_env_value() {
	# container_env_value <name> -> value on stdout, non-zero if unset.
	# Reads the container's environment through podman inspect output, so
	# values (including secrets) never appear on any command line.
	local wanted="$1" line
	while IFS= read -r line; do
		case $line in
		"${wanted}="*) printf '%s' "${line#"${wanted}="}" && return 0 ;;
		esac
	done <<<"$(inspect_field '{{range .Config.Env}}{{println .}}{{end}}')"
	return 1
}

container_label_value() {
	inspect_field "{{index .Config.Labels \"${OWNERSHIP_LABEL_KEY}\"}}"
}

die_mismatch() {
	# die_mismatch <mismatch-phrase>... : report a foreign or mismatching
	# same-name container by field/resource name only and fail closed.
	printf 'dev-db: existing container %s does not match this helper or the requested configuration; mismatching: %s\n' \
		"$CONTAINER_NAME" "$*" >&2
	printf 'dev-db: refusing to report its state, start, stop, or otherwise mutate or delete it; inspect it manually with: podman container inspect %s\n' \
		"$CONTAINER_NAME" >&2
	exit "$EXIT_CONFIG"
}

verify_container_static() {
	# Fail closed unless the existing same-name container is demonstrably
	# this helper's resource, using only the static, secret-free identity
	# contract: ownership label, pinned image, expected named persistent
	# volume, and a single explicit loopback PostgreSQL publication. Needs
	# no PG* inputs, so status and stop keep their no-credentials contract.
	# Reports field/resource NAMES only and never mutates the resource.
	local mismatches=()

	# Ownership: the stable, non-secret marker this helper sets at creation.
	if [ "$(container_label_value)" != "$OWNERSHIP_LABEL_VALUE" ]; then
		mismatches+=("ownership label (${OWNERSHIP_LABEL_KEY})")
	fi

	# Resource identity: created from the pinned reference and running the
	# pinned image content. podman normalizes ImageName to repo@digest, and
	# the image's RepoDigests prove the content is the pinned digest.
	local expected_image_name="${IMAGE_REF%@*}"
	expected_image_name="${expected_image_name%:*}@${IMAGE_REF##*@}"
	local image_name image_id repo_digests
	image_name="$(inspect_field '{{.ImageName}}')"
	image_id="$(inspect_field '{{.Image}}')"
	repo_digests="$(podman image inspect --format '{{json .RepoDigests}}' "$image_id" 2>/dev/null || true)"
	if [ "$image_name" != "$expected_image_name" ] ||
		! printf '%s' "$repo_digests" | grep -qF "\"${expected_image_name}\""; then
		mismatches+=('image reference (expected the pinned PostgreSQL 18.6 digest)')
	fi

	# Persistent storage: exactly the expected named volume at the expected
	# destination (foreign or anonymous volumes and wrong destinations —
	# including the pre-18 /var/lib/postgresql/data path — fail closed).
	if [ "$(container_mounts_spec)" != "volume,${VOLUME_NAME},${PGDATA_MOUNT};" ]; then
		mismatches+=("persistent data volume (expected named volume ${VOLUME_NAME} mounted at ${PGDATA_MOUNT})")
	fi

	# Network boundary: exactly one publication in total — the PostgreSQL
	# container port bound exactly once to an explicit loopback host address
	# with a single valid host port number. Any second binding, loopback or
	# not, on the same or another container-port key, fails closed. Equality
	# with the requested PGPORT/PGHOST family is enforced additionally by
	# the start path, which knows the configuration. The spec renders one
	# "<ip>:<port> "-suffixed binding per key and one "; "-separated key
	# group, so strictness means: one key group, one binding token, and an
	# exactly-matching loopback ip:port form.
	local ports single key bindings binding port_value port_reason=''
	ports="$(container_ports_spec)"
	single="${ports%;}"
	key="${single%%=*}"
	bindings="${single#*=}"
	binding="${bindings% }"
	case $single in
	*';'*) port_reason='expected exactly one container-port mapping' ;;
	esac
	if [ -z "$port_reason" ] && [ "$key" != "${CONTAINER_PORT}/tcp" ]; then
		port_reason="expected exactly the ${CONTAINER_PORT}/tcp mapping"
	fi
	if [ -z "$port_reason" ]; then
		case $binding in
		*' '*) port_reason='expected exactly one host binding' ;;
		esac
	fi
	if [ -z "$port_reason" ]; then
		case $binding in
		'127.0.0.1:'* | '::1:'*)
			port_value="${binding##*:}"
			case $port_value in
			'' | *[!0-9]*)
				port_reason='host port is not a valid TCP port number'
				;;
			esac
			if [ -z "$port_reason" ]; then
				# force base 10 so a leading zero can never parse as octal
				port_value=$((10#$port_value))
				if [ "$port_value" -lt 1 ] || [ "$port_value" -gt 65535 ]; then
					port_reason='host port is outside 1-65535'
				fi
			fi
			;;
		*)
			port_reason="expected a single explicit loopback binding of ${CONTAINER_PORT}/tcp"
			;;
		esac
	fi
	if [ -n "$port_reason" ]; then
		mismatches+=("published port (${port_reason})")
	fi

	if [ "${#mismatches[@]}" -gt 0 ]; then
		die_mismatch "${mismatches[@]}"
	fi
}

verify_existing_container() {
	# Start path: the static helper-owned resource contract, then the
	# requested configuration (exact published port matching the validated
	# PGHOST loopback form and PGPORT, plus the initialization
	# database/user/password). Compared in memory; never printed. Requires
	# require_pg_config to have run first.
	verify_container_static

	local mismatches=()
	if [ "$(container_ports_spec)" != "${CONTAINER_PORT}/tcp=${PUBLISH_HOST_IP}:${PGPORT} ;" ]; then
		mismatches+=('published port (expected the explicit loopback publish equal to PGPORT)')
	fi

	local value
	if value="$(container_env_value POSTGRES_DB)" && [ "$value" = "$PGDATABASE" ]; then :; else
		mismatches+=('initialization database (POSTGRES_DB)')
	fi
	if value="$(container_env_value POSTGRES_USER)" && [ "$value" = "$PGUSER" ]; then :; else
		mismatches+=('initialization user (POSTGRES_USER)')
	fi
	if value="$(container_env_value POSTGRES_PASSWORD)" && [ "$value" = "$PGPASSWORD" ]; then :; else
		mismatches+=('initialization password (POSTGRES_PASSWORD)')
	fi

	if [ "${#mismatches[@]}" -gt 0 ]; then
		die_mismatch "${mismatches[@]}"
	fi
}

report_ready() {
	local endpoint
	endpoint="$(published_port)"
	printf 'dev-db: %s: ready (PostgreSQL accepting connections at %s; container %s, volume %s)\n' \
		"$CONTAINER_NAME" "${endpoint:-unknown published endpoint}" "$CONTAINER_NAME" "$VOLUME_NAME"
}

wait_until_ready() {
	# Bounded wait for a finite, clearly reported ready/not-ready outcome.
	# Loops only while the container is running; never claims success before
	# the container healthcheck reports healthy.
	local deadline=$((SECONDS + READY_TIMEOUT_SECONDS))
	local raw health
	printf 'dev-db: waiting up to %ss for PostgreSQL readiness (container %s)...\n' \
		"$READY_TIMEOUT_SECONDS" "$CONTAINER_NAME"
	while [ "$SECONDS" -lt "$deadline" ]; do
		raw="$(container_state)"
		if [ "$raw" != "running" ]; then
			local exit_code
			exit_code="$(container_exit_code)"
			die "$EXIT_NOT_READY" "container stopped during startup (state: ${raw:-absent}, exit code: ${exit_code:-unknown}); inspect with: podman logs ${CONTAINER_NAME}"
		fi
		health="$(container_health)"
		if [ "$health" = "healthy" ]; then
			report_ready
			return 0
		fi
		sleep "$POLL_INTERVAL_SECONDS"
	done
	health="$(container_health)"
	die "$EXIT_NOT_READY" "PostgreSQL did not become ready within ${READY_TIMEOUT_SECONDS}s (health: ${health:-unknown}); inspect with: podman logs ${CONTAINER_NAME} or podman healthcheck run ${CONTAINER_NAME}"
}

cmd_start() {
	local raw health
	if podman container exists "$CONTAINER_NAME"; then
		# Prove the existing resource is this helper's and matches the
		# requested configuration before starting or accepting it.
		verify_existing_container
		raw="$(container_state)"
		health="$(container_health)"
		if [ "$raw" = "running" ]; then
			if [ "$health" = "healthy" ]; then
				printf 'dev-db: PostgreSQL is already ready (container %s)\n' "$CONTAINER_NAME"
				return 0
			fi
			printf 'dev-db: container %s is running but not ready yet (health: %s)\n' \
				"$CONTAINER_NAME" "${health:-not yet evaluated}"
			wait_until_ready
			return 0
		fi
		printf 'dev-db: starting existing container %s (data volume %s is preserved)...\n' \
			"$CONTAINER_NAME" "$VOLUME_NAME"
		if ! podman start "$CONTAINER_NAME"; then
			die "$EXIT_NOT_READY" "podman start failed for ${CONTAINER_NAME}; inspect with: podman logs ${CONTAINER_NAME}"
		fi
		wait_until_ready
		return 0
	fi

	# First creation: translate the native PG* application contract to the
	# official image's supported initialization inputs (POSTGRES_USER,
	# POSTGRES_DB, POSTGRES_PASSWORD). The values are exported and passed as
	# bare --env options so they travel through the environment, not the
	# command line. POSTGRES_PASSWORD is secret-bearing and is never printed.
	# The image initializes only when the mounted volume has no existing
	# database; an existing data directory is left untouched, so repeated
	# starts never reinitialize or erase persisted data.
	printf 'dev-db: creating container %s from %s\n' "$CONTAINER_NAME" "$IMAGE_REF"
	export POSTGRES_USER="$PGUSER"
	export POSTGRES_DB="$PGDATABASE"
	export POSTGRES_PASSWORD="$PGPASSWORD"
	if ! podman run --detach \
		--name "$CONTAINER_NAME" \
		--label "${OWNERSHIP_LABEL_KEY}=${OWNERSHIP_LABEL_VALUE}" \
		--env POSTGRES_USER \
		--env POSTGRES_DB \
		--env POSTGRES_PASSWORD \
		--publish "${PUBLISH_HOST}:${PGPORT}:${CONTAINER_PORT}" \
		--volume "${VOLUME_NAME}:${PGDATA_MOUNT}" \
		--health-cmd 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" -h 127.0.0.1' \
		--health-interval 5s \
		--health-timeout 3s \
		--health-retries 3 \
		--health-start-period 30s \
		"$IMAGE_REF" \
		>/dev/null
	then
		die "$EXIT_NOT_READY" "podman run failed for ${CONTAINER_NAME}; see the podman error above"
	fi
	wait_until_ready
}

cmd_stop() {
	if ! podman container exists "$CONTAINER_NAME"; then
		printf 'dev-db: %s: absent; nothing to stop\n' "$CONTAINER_NAME"
		return 0
	fi

	# Never stop, delete, or otherwise mutate a resource this helper does
	# not demonstrably own (static identity contract, no PG* inputs).
	verify_container_static

	local raw
	raw="$(container_state)"
	if [ "$raw" != "running" ] && [ "$raw" != "paused" ]; then
		printf 'dev-db: %s: already stopped (state: %s); container and data volume %s are preserved\n' \
			"$CONTAINER_NAME" "$raw" "$VOLUME_NAME"
		return 0
	fi

	printf 'dev-db: stopping %s (timeout %ss)...\n' "$CONTAINER_NAME" "$STOP_TIMEOUT_SECONDS"
	if ! podman stop --time "$STOP_TIMEOUT_SECONDS" "$CONTAINER_NAME"; then
		die "$EXIT_NOT_READY" "podman stop failed for ${CONTAINER_NAME}; check with: podman ps -a --filter name=${CONTAINER_NAME}"
	fi
	printf 'dev-db: %s stopped; the container and data volume %s are preserved (nothing is deleted)\n' \
		"$CONTAINER_NAME" "$VOLUME_NAME"
}

cmd_status() {
	if ! podman container exists "$CONTAINER_NAME"; then
		printf 'dev-db: %s: absent (no development database container)\n' "$CONTAINER_NAME"
		return "$EXIT_ABSENT"
	fi

	# Never report the state of — and in particular never report ready — a
	# resource this helper does not demonstrably own (static identity
	# contract, no PG* inputs).
	verify_container_static

	local raw health
	raw="$(container_state)"
	health="$(container_health)"
	case "$raw" in
	running)
		case "$health" in
		healthy)
			report_ready
			return 0
			;;
		unhealthy)
			printf 'dev-db: %s: unhealthy; inspect with: podman logs %s or podman healthcheck run %s\n' \
				"$CONTAINER_NAME" "$CONTAINER_NAME" "$CONTAINER_NAME"
			return "$EXIT_NOT_READY"
			;;
		*)
			printf 'dev-db: %s: starting (health: %s)\n' \
				"$CONTAINER_NAME" "${health:-not yet evaluated}"
			return "$EXIT_NOT_READY"
			;;
		esac
		;;
	paused)
		printf 'dev-db: %s: paused (not ready)\n' "$CONTAINER_NAME"
		return "$EXIT_NOT_READY"
		;;
	*)
		printf 'dev-db: %s: stopped (state: %s); data volume %s is preserved\n' \
			"$CONTAINER_NAME" "$raw" "$VOLUME_NAME"
		return "$EXIT_STOPPED"
		;;
	esac
}

main() {
	local action="${1:-}"
	if [ "$#" -ne 1 ]; then
		usage >&2
		die "$EXIT_USAGE" "expected exactly one action (start, stop, or status); got $# argument(s)"
	fi
	case "$action" in
	start)
		check_runtime
		require_pg_config
		cmd_start
		;;
	stop)
		check_runtime
		cmd_stop
		;;
	status)
		check_runtime
		cmd_status
		;;
	-h | --help | help)
		usage
		;;
	*)
		usage >&2
		die "$EXIT_USAGE" "unknown action: ${action} (expected start, stop, or status)"
		;;
	esac
}

main "$@"
