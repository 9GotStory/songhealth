# #464 evidence: the two host sizes measured on the rehearsal machine (Feature 016) — a rehearsal

**This is not a benchmark of any provider's host, and it approves nothing: no size and no
provider.** It measured the whole of Songhealth as it will run (Ubuntu Server 26.04, the proxy,
PostgreSQL, the application with its startup build, and the nightly Recovery Set) on the rehearsal
machine, a QEMU/KVM guest on the workstation, at the two sizes #464 names: 4 vCPU and 2 vCPU, both
with 8 GB (Product Owner decision 1 below). Its figures are rehearsal evidence, never production
acceptance (spec #450 "The rehearsal"); they inform the Product Owner's choice of the Production
host. Run on 2026-11-29 by Claude Code. This is a self-run record, not an independent review, and
not the Product Owner's acceptance.

- **The machine:** the rehearsal machine of #456, Ubuntu 26.04.1 with kernel `7.0.0-44-generic`.
  Each round started it with `scripts/rehearsal/vm.sh start`, its size given by `REHEARSAL_CPUS` and
  `REHEARSAL_MEMORY_MB`, and stopped it at the end; the script's default size (4 vCPU, 6 GB) is
  unchanged. The Deployment account ran every Songhealth step; the machine's administrator account
  sent the request set and ran the huge pages' `sysctl` and the disk reads through `sudo`.
- **The Release:** 1.0.0-rc.3, image
  `localhost/songhealth-app:1.0.0-rc.3@sha256:0cbe0a6ecb4e523098444c4025abc4a50e2e7d36a76e72e33373e888a94dc6d6`,
  as each Recovery Set's record names it (part `A-4cpu-8g/recovery-set`).
- **The content:** the demo dataset with 201 synthetic pictures of about 5 MB (#460), a media volume
  of 1.01 GB. Each Recovery Set's check passed with 82 tables, 886 rows, 246 media files and 90
  migrations.
- **The workstation:** an Intel Core i7-7700HQ (4 cores, 8 threads, 2.8 to 3.8 GHz) with 15.5 GiB, a
  zram swap of 8 GiB held in its own memory, and `systemd-oomd` active. The development runtime kept
  running (about 320 MB), as the Product Owner's ask said. Other work ran on the workstation during
  every round, outside this session ("Limitations").
- **The Product Owner's answers** before the rounds (#464 comment 7256677896): 1, both sizes with 8
  GB; 2, huge pages off then on, with pgbench on a scratch database and the request set; 3, a fixed
  request set through Caddy, which is not a load test; 4, swap assessed from the measured data, with
  no change to the machine. After the report, AC9's answer (#464 comment 7264314652): the rehearsal
  machine is kept, shut down when not in use; and the answers to its two proposals (#464 comment
  7264677850): a 2 GB swap file, no huge pages reserved ("Open questions").
- **The rounds:** four, one size at a time. A, 4 vCPU, 13:45:54Z to 14:16:39Z; B, 2 vCPU, 14:17:28Z
  to 14:47:24Z; then a second pair, A2 from 14:48:23Z to 15:19:44Z and B2 from 15:19:44Z to
  15:51:13Z, run because round A had more of the workstation's other work than round B. Each ended
  `round exit 0` (parts `<round>/round-out`), with no OOM kill. The second pair is a deviation: the
  Product Owner's answers named one Recovery Set by hand at each size, and Claude Code ran the
  second pair on its own judgement, saying so as it started, which made two more sets by hand.
- **The transcript:** [`464-host-sizes-transcript.txt`](464-host-sizes-transcript.txt) (SHA-256
  `db3cc141…39c6`): the workstation at the ask, V8's heap limits, the comparison, each start, then
  each round's files whole, the cleanup after them, the Deployment account's limits and QEMU's
  memory at the launch, with the SHA-256 of the per-second samples and the request logs, which stay
  in the session's scratch folder. Left out: the workstation's process list, its hostname and its
  home folder; Podman's `oom_score_adj` warnings (1,343 lines in round A) and two lines of the
  workstation's other work that the OOM check matched on "room", each counted where it was left out.
  It holds no secret, key, address or credential.

## How it was measured

Each round ran one script, `round.sh <label> <vCPUs> <memory MB>`, from the session's scratch folder
(`.tmp/464`, not committed). It refused to start between 02:30 and 04:30 Asia/Bangkok, around the
03:00 nightly run and the 04:00 backup stand-in (#460's note), or while the machine was running, so
each size ran on its own (AC1). In order:

1. A snapshot of the workstation, then its sampler every second: `/proc/meminfo`, `/proc/stat`,
   `/proc/pressure/memory`, zram, and QEMU's resident memory, swap and CPU time.
2. The machine started; its own sampler every second from the moment SSH answered: `/proc/meminfo`
   (used memory is `MemTotal - MemAvailable`), `/proc/stat` with steal,
   `/proc/pressure/{memory,cpu,io}`, and `memory.current`, `memory.peak` and `cpu.stat` of the
   application's, the database's and the Recovery Set's services. Boot was read from the units'
   monotonic timestamps.
3. Ten minutes idle.
4. Three cycles, 20 s apart, each command timed: `systemctl --user stop songhealth-app.service`,
   `systemctl --user stop songhealth-db.service`, `systemctl --user start songhealth-db.service`,
   `systemctl --user start songhealth-app.service`.
5. The request set, huge pages off, sent by the administrator account: four pages (`/`, `/news`,
   `/news/demo-news-health-fair` and a search in Thai) through Caddy, at the site's name on
   `127.0.0.1` with the test CA. Two of each to warm up; 50 of each page one at a time; then four
   connections at once, 50 requests of one page each. One `curl` a connection, reusing it.
6. The nightly run by hand: `systemctl --user start songhealth-recovery-set.service`
   (`production-foundation.md` §7.9), and its record `nightly-recovery-set.json`.
7. pgbench in the database's container, on a scratch database: `pgbench -i -s 10 -q pgbench_464`, a
   15 s warm-up, then three runs each of `pgbench -n -S -c 4 -j 2 -T 60` (select-only) and
   `pgbench -n -c 4 -j 2 -T 60` (TPC-B-like).
8. Huge pages on: both units stopped, `sudo sysctl -w vm.nr_hugepages=75` (PostgreSQL's
   `shared_memory_size_in_huge_pages`), both started, `huge_pages_status=on`; then pgbench and the
   request set again.
9. Huge pages off again: both units stopped, `vm.nr_hugepages=0`, a runtime setting written to no
   file, both started, `huge_pages_status=off`; then `dropdb pgbench_464`.
10. Disk: `df`, `podman system df`, `du` of the sets, both volumes, the container storage and the
    top folders, and `qemu-img info` of the disk image on the workstation.
11. The machine stopped, timed from the power-down to the unit inactive. Then the unit's journal,
    the user journal, the kernel's and `systemd-oomd`'s lines were read for an OOM kill (#457's
    note).

The five starts and stops of each unit are the three cycles and the two huge-pages restarts. V8's
heap limit was read in the application's container (`node -e` printing
`v8.getHeapStatistics().heap_size_limit`), and on the workstation for other sizes with
`systemd-run --user --scope -p MemoryMax=<size> node -e …`: Node takes the smaller of the machine's
memory and its cgroup's limit.

## The sizes (AC1)

- **4 vCPU with 8 GB:** rounds A and A2, as #464 names it.
- **2 vCPU with 8 GB, in place of 12 GB:** rounds B and B2. The workstation could not really give 12
  GB. At the ask it had 10.1 GiB available, with 2.5 GiB of its zram swap in use (part
  `workstation-at-the-ask`). With the 8 GB machine running, its available memory fell to 4,037 MiB
  at the lowest, and up to 688 MiB of QEMU's memory went into its zram. The Product Owner chose 8 GB
  for both (decision 1), which compares the CPUs at the same memory (AC1). Every 12 GB figure below
  is a calculated estimate.
- **Each size on its own:** `round.sh` refuses to start while the machine's unit is active, and the
  four rounds' times do not overlap.

## Measured results (AC2, AC3)

From the transcript, one column a round (part `compare`). "Other work" is the workstation's busy
threads less QEMU's. A phase's CPU is the whole machine's use, as a share of its vCPUs; "CPU
pressure" is the share of time a task waited for a CPU.

| What | A-4cpu-8g | A2-4cpu-8g | B-2cpu-8g | B2-2cpu-8g |
| --- | --- | --- | --- | --- |
| **The machine** | | | | |
| vCPUs | 4 | 4 | 2 | 2 |
| Memory the guest sees (MemTotal) | 7,936 MiB | 7,936 MiB | 7,937 MiB | 7,937 MiB |
| Other work on the workstation, mean | 2.02 of 8 threads | 1.70 of 8 threads | 0.89 of 8 threads | 2.37 of 8 threads |
| Steal inside the machine, whole round | 1.9 % | 2.2 % | 0.2 % | 1.1 % |
| **Startup** | | | | |
| Boot: launch to the application healthy | 65.4 s (3.4 s to the kernel, then 62.0 s) | 56.1 s (1.4 s to the kernel, then 54.7 s) | 76.1 s (1.7 s to the kernel, then 74.4 s) | 89.1 s (3.5 s to the kernel, then 85.7 s) |
| Database start (five) | 5.9 to 6.4 s | 6.3 to 7.0 s | 6.0 to 6.3 s | 6.1 to 6.5 s |
| Application start with the startup build (five) | 22.8 to 33.8 s | 24.1 to 35.6 s | 22.6 to 23.6 s | 22.7 to 35.5 s |
| **Stop** | | | | |
| Application stop (five) | 0.40 to 0.70 s | 0.39 to 2.32 s | 0.45 to 0.48 s | 0.51 to 0.68 s |
| Database stop (five) | 0.52 to 2.25 s | 0.53 to 6.42 s | 0.53 to 1.51 s | 0.59 to 1.53 s |
| Machine shutdown, power-down to off | 5.8 s | 8.3 s | 4.6 s | 4.6 s |
| **Memory** | | | | |
| Whole machine, peak used (MemTotal - MemAvailable), and its phase | 3,031 MiB (rs) | 2,978 MiB (hpoff-restart) | 3,065 MiB (hpon-restart) | 2,840 MiB (hpon-restart) |
| Whole machine, peak used while no huge pages were reserved | 3,031 MiB (rs) | 2,978 MiB (hpoff-restart) | 2,788 MiB (cycle3) | 2,784 MiB (cycle3) |
| Whole machine, used at idle (peak) | 810 MiB | 806 MiB | 753 MiB | 781 MiB |
| Application service at boot (systemd MemoryPeak) | 2,748 MiB | 2,750 MiB | 2,580 MiB | 2,607 MiB |
| Application service over the five starts (MemoryPeak) | 2,342 to 2,400 MiB | 2,303 to 2,460 MiB | 2,313 to 2,443 MiB | 2,275 to 2,339 MiB |
| Database service, peak before pgbench (boot to the Recovery Set) | 174 MiB | 173 MiB | 173 MiB | 173 MiB |
| Database service, peak with pgbench running in its container | 581 MiB | 686 MiB | 687 MiB | 686 MiB |
| Recovery Set service, peak | 2,133 MiB | 2,134 MiB | 2,134 MiB | 2,133 MiB |
| Anonymous memory, peak | 2,428 MiB | 2,369 MiB | 2,318 MiB | 2,252 MiB |
| Committed_AS, peak | 2,240 MiB | 2,208 MiB | 2,278 MiB | 2,176 MiB |
| Page cache, peak (reclaimable) | 3,536 MiB | 3,644 MiB | 3,668 MiB | 3,641 MiB |
| Memory pressure inside (some) | 0.00 % | 0.00 % | 0.00 % | 0.00 % |
| **CPU (share of the machine's vCPUs)** | | | | |
| Idle, ten minutes | 0.10 vCPU (2.5 %), peak 35.1 % | 0.09 vCPU (2.2 %), peak 21.6 % | 0.09 vCPU (4.6 %), peak 48.7 % | 0.11 vCPU (5.5 %), peak 51.3 % |
| Boot | 1.04 vCPU (25.9 %), peak 98.1 % | 1.04 vCPU (26.1 %), peak 92.5 % | 0.93 vCPU (46.6 %), peak 100.0 % | 0.85 vCPU (42.3 %), peak 99.0 % |
| A stop and start of both units | 1.32 vCPU (33.0 %) | 1.18 vCPU (29.5 %) | 1.03 vCPU (51.5 %) | 1.05 vCPU (52.5 %) |
| The request set | 2.03 vCPU (50.8 %), peak 60.1 %; CPU pressure 15.4 % | 1.96 vCPU (48.9 %), peak 65.0 %; CPU pressure 14.0 % | 1.57 vCPU (78.6 %), peak 88.2 %; CPU pressure 47.2 % | 1.59 vCPU (79.6 %), peak 89.4 %; CPU pressure 49.4 % |
| The Recovery Set | 1.11 vCPU (27.6 %), peak 94.9 % | 1.18 vCPU (29.5 %), peak 99.5 % | 1.09 vCPU (54.3 %), peak 99.4 % | 0.96 vCPU (47.8 %), peak 99.4 % |
| pgbench | 1.81 vCPU (45.3 %), peak 90.6 %; CPU pressure 15.6 % | 1.82 vCPU (45.6 %), peak 89.3 %; CPU pressure 15.7 % | 1.31 vCPU (65.5 %), peak 100.0 %; CPU pressure 50.5 % | 1.24 vCPU (62.2 %), peak 100.0 %; CPU pressure 49.8 % |
| **The request set (median / p95, rate)** | | | | |
| One at a time, huge pages off | 22.0 / 83.1 ms, 30.5/s | 21.8 / 61.1 ms, 35.5/s | 23.0 / 69.9 ms, 34.3/s | 23.4 / 68.3 ms, 33.0/s |
| Four at once, huge pages off | 59.4 / 143.0 ms, 41.8/s | 48.1 / 117.7 ms, 45.1/s | 54.2 / 147.4 ms, 44.7/s | 61.8 / 177.8 ms, 38.2/s |
| One at a time, huge pages on | 21.6 / 76.9 ms, 31.8/s | 24.0 / 104.5 ms, 26.6/s | 21.2 / 66.7 ms, 36.5/s | 21.6 / 71.1 ms, 36.6/s |
| Four at once, huge pages on | 59.6 / 139.5 ms, 39.3/s | 73.8 / 169.9 ms, 31.6/s | 53.4 / 139.7 ms, 46.0/s | 53.6 / 146.6 ms, 46.0/s |
| Statuses (off; on) | all 200; all 200 | all 200; all 200 | all 200; all 200 | all 200; all 200 |
| **The Recovery Set, by hand** | | | | |
| The whole run | 61.9 s, exit 0 | 61.6 s, exit 0 | 46.1 s, exit 0 | 61.1 s, exit 0 |
| The site stopped (downtimeSeconds) | 61.6 s | 61.3 s | 45.8 s | 60.8 s |
| Its steps | stop 0.7, take 21.8, check 5.1, start 33.9 s | stop 0.6, take 23.0, check 4.0, start 33.8 s | stop 0.4, take 18.4, check 4.2, start 22.8 s | stop 0.8, take 22.1, check 3.9, start 34.0 s |
| The set's bytes | 1005663151 | 1005663152 | 1005663152 | 1005663147 |
| **PostgreSQL, pgbench tps, mean (range of three)** | | | | |
| Select-only, huge pages off | 28,095 (27,834 to 28,469) | 28,488 (27,102 to 29,426) | 22,633 (22,556 to 22,729) | 17,567 (17,008 to 18,054) |
| Select-only, huge pages on | 25,938 (24,171 to 28,514) | 28,213 (23,436 to 31,247) | 22,751 (22,733 to 22,783) | 22,087 (21,652 to 22,314) |
| TPC-B-like, huge pages off | 243 (231 to 251) | 249 (241 to 256) | 264 (249 to 283) | 249 (240 to 261) |
| TPC-B-like, huge pages on | 241 (232 to 250) | 161 (112 to 249) | 266 (253 to 278) | 264 (234 to 285) |
| **Disk, after the round** | | | | |
| The machine's root file system used | 18.1 GB of 40.4 GB | 18.1 GB of 40.4 GB | 18.1 GB of 40.4 GB | 18.1 GB of 40.4 GB |
| Seven Recovery Sets | 7.04 GB | 7.04 GB | 7.04 GB | 7.04 GB |
| Container storage (three images, two in use, and both volumes) | 4.58 GB | 4.58 GB | 4.58 GB | 4.58 GB |
| The database volume | 0.35 GB | 0.35 GB | 0.35 GB | 0.35 GB |
| The media volume | 1.01 GB | 1.01 GB | 1.01 GB | 1.01 GB |
| The journal | 203M | 211M | 203M | 211M |
| The backup stand-in's Restic repository (rehearsal only) | 1.01 GB | 1.01 GB | 1.01 GB | 1.01 GB |
| The disk image on the workstation | 22.9 GiB | 23.9 GiB | 23.9 GiB | 24.6 GiB |
| **The workstation** | | | | |
| MemAvailable, lowest | 4,073 MiB | 4,037 MiB | 5,303 MiB | 4,494 MiB |
| QEMU's resident memory, peak | 6,330 MiB | 6,738 MiB | 6,849 MiB | 6,647 MiB |
| QEMU's memory in the workstation's swap (zram), peak | 688 MiB | 359 MiB | 0 MiB | 225 MiB |
| Memory pressure (some) | 0.24 % | 0.28 % | 0.14 % | 0.20 % |

**Each application start,** in order (the three cycles, then the restarts with huge pages on and
off), with the workstation's other work over it in threads (part `starts`):

| Round | Application starts (other work) |
| --- | --- |
| A, 4 vCPU | 23.8 s (1.51); 23.8 s (1.75); 23.4 s (1.83); 22.8 s (1.81); 33.8 s (3.19) |
| A2, 4 vCPU | 24.1 s (0.89); 34.2 s (2.92); 24.9 s (2.44); 24.2 s (1.96); 35.6 s (3.52) |
| B, 2 vCPU | 22.6 s (0.65); 22.8 s (0.51); 22.8 s (0.40); 23.6 s (0.35); 22.6 s (0.24) |
| B2, 2 vCPU | 35.4 s (3.55); 35.2 s (3.14); 35.5 s (2.78); 34.9 s (1.60); 22.7 s (0.28) |

The starts fall in two groups at both sizes: 22.6 to 24.9 s, and 33.8 to 35.6 s. Each start in the
slower group had 1.60 to 3.55 threads of other work over it; round B, the quietest, had none in that
group.

**Earlier figures on the same machine** (4 vCPU and 6 GB), and the workstation's own, as
`production-foundation.md` records them:

| What | Figure | Source |
| --- | --- | --- |
| The first start, 90 migrations applied | 35.7 s; later starts 34 to 42 s; healthy 68 s after boot | #456, §4.7 |
| The application service's peak; the whole machine's | 2,469 MiB; 2,549 MiB, no swap | #456, §4.7 |
| The T016 run: the application's start; the database's | 22.5 to 24.2 s (ten); 6.0 to 6.5 s (nine) | #459, §4.7 |
| The T016 run: the application's stop; the database's | 0.36 to 0.53 s; 0.51 to 0.63 s | #459, §4.7 |
| The T016 run: the application service's peak; the whole machine's | 2,526 MiB; at most 3,023 MiB used of 5,919 MiB | #459, §4.7 |
| The nightly run, whole: by hand, by the unit, by the timer | 53.7 s, 44.0 s, 42.7 s; a set of about 1,005,672,750 bytes | #460, §7.9 |
| The T028 rehearsal, "stores gone" to "ready" | 108 s | #461, §7.10 |
| The workstation: the startup gate's build alone | 12.4 to 19.4 s; peak 2,093 to 2,164 MiB | #453, §7.1 |
| The workstation: the server's start; its peak while serving | 2.48 to 3.82 s; 123 to 150 MiB | #453, §7.1 |

## 4 vCPU against 2 vCPU at the same memory (AC1)

Measured, at 8 GB:

- **Memory: close, and a little more at 4 vCPU.** With no huge pages reserved, the whole machine's
  peak used was 2,978 to 3,031 MiB at 4 vCPU and 2,784 to 2,788 MiB at 2 vCPU, about 190 to 250 MiB
  more at 4; with the 150 MiB of huge pages reserved, rounds B2 and B reached 2,840 and 3,065 MiB.
  The application service peaked at boot at 2,748 to 2,750 MiB against 2,580 to 2,607 MiB, and over
  the five starts at 2,303 to 2,460 MiB against 2,275 to 2,443 MiB; the Recovery Set's service at
  2,133 to 2,134 MiB at both. At idle the machine used 806 to 810 MiB against 753 to 781 MiB. What
  held the difference was not read.
- **One application start: the same.** 22.6 to 24.9 s in the faster group, at both sizes. A stop and
  start of both units used 1.18 to 1.32 vCPU on average at 4 vCPU, and 1.03 to 1.05 at 2.
- **The machine's boot: longer at 2 vCPU.** 76.1 and 89.1 s from the launch to the application
  healthy, against 56.1 and 65.4 s.
- **The stops: the same.** Under a second for most. The longest came in round A2, which had much
  other work: 2.32 s for the application and 6.42 s for the database.
- **The Recovery Set: as its start went.** 61.6 and 61.3 s of downtime at 4 vCPU, 45.8 and 60.8 s at
  2, most of it the start step: 22.8 s in round B, 33.8 to 34.0 s in the other three, the same two
  groups as the starts.
- **The request set: the same times, less room.** One at a time, the median was 21.2 to 24.0 ms at
  both sizes; four at once, 48.1 to 73.8 ms at 4 vCPU and 53.4 to 61.8 ms at 2. Over the whole set,
  one at a time and then four at once, the machine's use was 79 to 80 % at 2 vCPU, with CPU pressure
  of 47 to 49 %, and 49 to 51 % at 4 vCPU, with 14 to 15 %.
- **PostgreSQL:** select-only, 25,938 to 28,488 tps at 4 vCPU against 17,567 to 22,751 at 2. The
  TPC-B-like test gave 241 to 266 at both sizes, except one mean of 161 in round A2 (one run of
  112).

What the figures fit, which is not measured:

- Songhealth's own work (a start, a page, a nightly run) is mostly one process at a time, so it ran
  about as fast on 2 vCPU as on 4 on this hardware. What 4 vCPU adds is room: for requests that
  arrive together, and for the host's other systems while Songhealth starts or takes its nightly
  set.
- The two groups of start times lie about one `HealthInterval=10s` of the application unit apart.
  That fits a start slowed by the workstation's other work, which missed one health check and waited
  for the next. The gate's journal lines that would show it were not read for the cycles.
- The TPC-B-like test commits each transaction, so its rate follows the disk's commits more than the
  CPUs, which fits its like rates at both sizes.
- The second pair's figures fall in the first pair's ranges for the memory, the faster starts and
  the requests one at a time, so round A's other work did not change those comparisons. The boot,
  the slower starts, the Recovery Set and pgbench's select-only rate moved with each round's other
  work (the starts table, and the boot, `rs` and `pgoff` rows of each round's summary).

## Memory (AC4)

**Overcommit.** In the machine, `vm.overcommit_memory = 0` (the kernel's heuristic) and
`vm.overcommit_ratio = 50`. Its `Committed_AS` peaked at 2,176 to 2,278 MiB, below its 7,936 MiB and
below the `CommitLimit` of 3,968 MiB, which mode 0 does not enforce. The workstation has the same
settings, with `Committed_AS` at 20.9 GiB against a `CommitLimit` of 15.7 GiB at the ask. QEMU's
`-m` reserved nothing ahead: its resident memory was 64 to 116 MiB at its first sample after the
launch (part `qemu-rss`) and grew as the guest touched its memory, which with no balloon device the
guest does not hand back. It reached 6,330 to 6,849 MiB, about the guest's used peak (under 3.1 GiB)
and its page cache (up to 3,668 MiB) together.

**Swap.** The machine has none (`SwapTotal: 0 kB`, no swap device). The workstation's zram held up
to 688 MiB of QEMU's memory in round A, 359 MiB in A2, 225 MiB in B2 and none in B. The guest cannot
see that, and its memory figures keep their meaning; what it cost the guest's timings was not
measured.

**Pressure.** Inside the machine, memory pressure was 0.00 % in every round
(`/proc/pressure/memory`, "some"). On the workstation it was 0.14 to 0.28 % over a round, with
available memory at 4,037 MiB at the lowest and `systemd-oomd` active. No OOM kill appears in the
unit's journal, the user journal, or the kernel's and `systemd-oomd`'s lines (parts `<round>/oom`).

**The machine's settings.** QEMU's `-m 8192` with no preallocation and no balloon device
(`balloon: 0`); transparent huge pages `madvise`; `vm.swappiness = 60`;
`vm.min_free_kbytes = 67584`; `vm.nr_hugepages = 0` outside the huge-pages phase (part
`<round>/settings-admin`). No container has a memory limit: `memory.max` is `max` in the
application's container, and the units set no `NODE_OPTIONS`. PostgreSQL: `shared_buffers` 128 MB,
`shared_memory_size` 150 MB, `max_connections` 100, `huge_pages=try` (part
`<round>/settings-account`).

**The Deployment account's limits.** None: `MemoryMax`, `MemoryHigh`, `MemorySwapMax` and
`CPUQuotaPerSecUSec` are `infinity` for its slice, its user manager, `app.slice` and the three
services, and every cgroup above them reads `max` for memory, swap and CPU (part `account-limits`,
read after the rounds with the machine at its default size). Nothing between the services and the
machine limited them; the contract leaves these limits to the host (`production-host-contract.md`
§6).

**V8's heap limit.** 2,248,146,944 bytes (2,144 MiB) in the application's container at 8 GB (part
`<round>/settings-account`). On the workstation, Node 26.13.0 sets the same limit for 6, 8 and 12
GB, and 4,395,630,592 bytes with its whole 15.5 GiB (part `heap-limits`).

**The same memory?** No. The two CPU counts were measured at the same memory, and their peaks differ
by about 190 to 250 MiB, more at 4 vCPU (above). Nothing here measured 12 GB, and this report does
not say a 12 GB machine uses the same memory: "Calculated estimates" states what that estimate rests
on.

## PostgreSQL and huge pages (Product Owner, #456 comment 7166769976 item 3)

Ubuntu 26.04's release notes warn of a PostgreSQL throughput and latency regression under Linux 7.0
unless huge pages are on (`production-foundation.md` §4.7). Measured, with the database restarted
for each setting: with no pages reserved, `huge_pages_status=off`, and PostgreSQL needs 75 pages of
2 MiB (`shared_memory_size_in_huge_pages`). With `vm.nr_hugepages=75`, `huge_pages_status=on`, and
no other process can use the 150 MiB reserved.

| Round | Other work, off; on (threads) | Select-only, off → on (tps) | TPC-B-like, off → on (tps) |
| --- | --- | --- | --- |
| A, 4 vCPU | 2.21; 2.40 | 28,095 → 25,938 (−7.7 %) | 243 → 241 |
| A2, 4 vCPU | 2.23; 2.60 | 28,488 → 28,213 (−1.0 %) | 249 → 161 (one run of 112) |
| B, 2 vCPU | 0.33; 0.34 | 22,633 → 22,751 (+0.5 %) | 264 → 266 |
| B2, 2 vCPU | 2.60; 0.43 | 17,567 → 22,087 (+25.7 %) | 249 → 264 |

With huge pages on, the request set's medians moved by 0.2 to 8.2 ms from those with them off,
either way, in rounds A, B and B2. In round A2, four at once was slower with them on, 48.1 → 73.8 ms
(45.1 → 31.6 requests a second), while its other work rose from 1.81 to 3.06 threads (the `load-off`
and `load-on` rows of its summary).

What the figures fit: no difference these rounds can separate from the workstation's other work. The
quietest pair, round B with 0.33 and 0.34 threads of other work, differs by 0.5 %. Round B2's 25.7 %
follows its other work, 2.60 threads while huge pages were off and 0.43 while they were on. At four
clients the regression the release notes describe did not show; more clients and more vCPUs were not
measured.

**Product Owner decision** (#464 comment 7264677850; proposed by this report): leave the Production
host's PostgreSQL as it is, `huge_pages=try` with no pages reserved. A reservation takes 150 MiB
from the host's other systems at all times, for a gain this measurement did not show. #466 records
`huge_pages_status`, and the question comes back if the host's own figures show the regression.

## Calculated estimates (AC2, AC3)

Each comes from the measured figures above and the assumptions below; none is measured.

**Memory.** The room left for other systems is the memory the machine sees less the whole machine's
used peak, which counts Ubuntu, the proxy and Songhealth together.

| Size | Memory the machine sees | Room at the highest peak measured (3,065 MiB, huge pages reserved) | Room at idle (810 MiB) |
| --- | --- | --- | --- |
| 4 or 2 vCPU, 8 GB (the measured size) | 7,936 MiB | about 4,870 MiB (4.8 GiB) | about 7,130 MiB (7.0 GiB) |
| 2 vCPU, 12 GB (not measured) | about 11,970 MiB | about 8,900 MiB (8.7 GiB) | about 11,160 MiB (10.9 GiB) |

- The memory a 12 GB machine sees: the kernel kept 225 MiB of the 6 GB machine (5,919 MiB seen) and
  about 255 MiB of the 8 GB one (7,936 to 7,937 MiB seen), about 15 MiB more for each GB. At 12 GB
  that is about 315 MiB, so about 11,970 MiB seen.
- The 12 GB row rests on assumption 2: Songhealth's peak does not grow with the machine's memory. At
  4 vCPU, between 6 and 8 GB it did not: at most 3,023 MiB at 6 GB (#459), 2,978 to 3,031 MiB at 8
  GB here. V8's heap limit is the same at 6, 8 and 12 GB.
- The peak comes with each start of the application, the nightly run's included. Outside the starts
  (idle, the request set, pgbench), the whole machine's peak used was 753 to 1,084 MiB (each round's
  summary, part `<round>/summary`). The page cache fills what is free (up to 3,668 MiB here), and
  the kernel gives it back as others ask.

**CPU.** The room is the vCPUs less the machine's mean use in a phase. Within a second, use reached
92.5 to 100 % of the machine during the boot at both sizes.

| Phase | 4 vCPU: used; room | 2 vCPU: used; room |
| --- | --- | --- |
| Idle | 0.09 to 0.10 vCPU; about 3.9 | 0.09 to 0.11 vCPU; about 1.9 |
| A stop and start of both units | 1.18 to 1.32 vCPU; about 2.7 to 2.8 | 1.03 to 1.05 vCPU; about 1.0 |
| The nightly run | 1.11 to 1.18 vCPU; about 2.8 to 2.9 | 0.96 to 1.09 vCPU; about 0.9 to 1.0 |
| The request set (one at a time, then four at once) | 1.96 to 2.03 vCPU; about 2.0, CPU pressure 14 to 15 % | 1.57 to 1.59 vCPU; about 0.4, CPU pressure 47 to 49 % |

These are the workstation's threads. A provider's vCPU is taken to be slower or shared (assumption
3), so the same work would take a larger share there.

**Disk.** Measured on the machine: 18.1 GB used of its 40.4 GB root file system.

- Ubuntu: `/usr` 2.30 GB, `/var` 0.79 GB (the journal's 0.20 to 0.21 GB among it), `/boot` 0.18 GB;
  about 3.3 GB.
- The Deployment account: 13.23 GB, with seven Recovery Sets of 7.04 GB and the container storage of
  4.58 GB among it; among the container storage, three images (two in use) of 1.94 GB, the database
  volume of 0.35 GB and the media volume of 1.01 GB.
- Rehearsal only: the backup stand-in's Restic repository, 1.01 GB under `/root`.
- Calculated: a nightly run holds an eighth set from its take until its prune (§7.9, steps 3 to 6),
  so the sets peak at eight, 8.0 GB with the demo dataset. With a real set of 1 to 1.5 GB
  (assumption 4), eight sets hold 8 to 12 GB and the media volume 1 to 1.5 GB. Ubuntu and Songhealth
  would then need about 17.5 to 22 GB at a nightly run's peak, before the host's own backup, its
  other systems and the journal's growth: 3.3 GB for Ubuntu, 13.2 GB for the account and an eighth
  set of 1.0 GB make 17.5 GB with the demo dataset; with sets of 1.5 GB, about 4 GB more for the
  eight sets and 0.5 GB more of media make about 22 GB.

## Swap (AC5)

What the data says: the machine has no swap and needed none. Memory pressure was 0.00 % in every
round; its used peak was at most 3,065 MiB of 7,936, its anonymous memory at most 2,428 MiB and
`Committed_AS` at most 2,278 MiB. The rest of what it held was page cache, up to 3,668 MiB, which
the kernel drops rather than swaps. The startup build's peak is the largest part of Songhealth's:
the application service peaked at 2,580 to 2,750 MiB at boot and at 2,275 to 2,460 MiB over the
other starts, page cache included, and the build alone at 2,093 to 2,164 MiB on the workstation
(#453, §7.1).

The assessment below is not measured.

What swap would cover: when the host's other systems peak at the moment Songhealth starts or takes
its nightly set, swap lets the kernel move memory nobody is using, such as idle processes' pages,
out of the way, instead of `systemd-oomd` or the kernel ending a process.

What it would not cover: the memory Songhealth needs at its peak. The startup build's memory is in
use for the whole start; swapped, it would make the start slower, by how much was not measured. Swap
is never counted as memory: a size is right when the host's memory holds Songhealth's peak with the
other systems' peaks beside it.

**Product Owner decision** (#464 comment 7264677850; proposed by this report): a 2 GB swap file
on the Production host, never counted as memory, the low end of the ticket's 2 to 4 GB, since
nothing measured here needed any. The report also proposed leaving `vm.swappiness` at Ubuntu's 60.
#466 records `swapon --show`, and swap in use after the first start or a nightly run is read as
memory running short, never as room. The host's settings are the host's project (ADR 0009):
setting the swap is a root step of the Operator's (`production-host-contract.md` §6).

## Assumptions (AC3)

Each is unmeasured; the estimates above rest on them.

1. The Production host runs what the rehearsal machine ran: Ubuntu 26.04, the Release's image, the
   five units, the nightly run and the watch, with the host's own proxy and backup in place of the
   stand-in's.
2. Songhealth's peak memory on a 12 GB machine stays near the 8 GB figure. Two facts support it, and
   neither proves it: Node 26.13.0 sets the same heap limit for 6, 8 and 12 GB (part `heap-limits`),
   and at 4 vCPU the whole machine's peak was 2,978 to 3,031 MiB at 8 GB and at most 3,023 MiB at 6
   GB (#459, `production-foundation.md` §4.7).
3. A provider's vCPU is slower than the workstation's thread, or shared (spec #450 "Assumptions":
   "The host's CPUs are slower than the workstation's").
4. A real Recovery Set is about 1 to 1.5 GB (spec #450 "Assumptions"); the demo dataset's is 1.0 GB,
   almost all of it the 201 synthetic pictures.
5. The other systems on the shared host (ADR 0009) do not reach their own peaks at the same moment
   as Songhealth's start or its nightly run.

## Limitations (AC3, AC6)

- **This is not a benchmark of any provider's host.** It measured a QEMU/KVM guest on the
  workstation, where each vCPU is one of the workstation's threads. A provider's vCPU, disk and
  network differ, and nothing here says how fast its host is.
- **The workstation was not quiet.** The Product Owner's ask said nothing else heavy would run;
  other work, outside this session, used on average 0.89 to 2.37 of its 8 threads over a round and
  up to 3.55 over a single start. The machine saw 0.2 to 2.2 % steal over a round. The second pair
  was run because round A had more of it than round B, and had as much again, so the quiet figures
  are round B's and round A2's boot and idle.
- **12 GB was not measured** (Product Owner decision 1); every 12 GB figure is an estimate.
- **The content is the demo dataset:** each set's check counted 82 tables, 886 rows and 246 media
  files, 201 of them synthetic pictures of about 5 MB (#460). The Legacy site holds 5,059 picture
  files (spec #450 "Confirmed facts"). Real content changes the Recovery Set's size and time, and
  the disk.
- **Small samples:** five starts and stops of each unit, one Recovery Set and three pgbench runs a
  setting in each round. The ranges say how far the rounds agreed, and no figure claims more
  precision.
- **One-second sampling** misses a shorter peak of the whole machine. The services' own peaks
  (`memory.peak`) do not, but they include the page cache their files brought in.
- **The request set is not a load test:** one client inside the machine, four pages, at most four
  connections, through Caddy at the loopback address. It shows what a burst costs, not how many
  visitors a size can serve.
- **pgbench is a synthetic workload** on a scratch database, not Songhealth's queries.
- **The disk** is a qcow2 file on the workstation's own disk, and the machine's network is QEMU's
  user-mode network.

## Ubuntu differences (AC7)

Every difference Feature 016's rehearsal found between Ubuntu Server 26.04 and the hosts the units
were written on, with what was done. The rows are `production-foundation.md` §4.7's table,
shortened; §4.7 holds each in full. Row 4 comes from #462's retro, and this ticket adds it to §4.7.

| # | Difference | Seen | Done |
| --- | --- | --- | --- |
| 1 | Podman 5.7.0 (`5.7.0+ds2-3build1`), where the units were written on Fedora's 6.x | The units started as written (#456) | Nothing changed |
| 2 | Packages Podman only recommends: `uidmap`, `catatonit`, `aardvark-dns`, `nftables` | Without `aardvark-dns` the startup gate failed with `EAI_AGAIN` (#456) | `scripts/host/root-setup.sh` installs them by name; a database started before `aardvark-dns` existed must be restarted once |
| 3 | `/usr/bin/stat` is uutils 0.10.0 | It printed the store guard's records as GNU's does (#456, #459) | The unit keeps `/usr/bin/stat`; T022 records it again (#467) |
| 4 | The uutils `install` 0.10.0 reads no pipe through `/dev/stdin` | #460's `host.env` line failed (#462 retro) | The scripts copy a temporary file; `lint:shell` refuses the pattern |
| 5 | AppArmor and `pasta` (Launchpad 2154379) | One denial a stop; the rootless network's teardown completes (#456) | No safeguard changed |
| 6 | The same denial ends the database's planned stop `failed` | Nine stops of nine (#459) | No safeguard and no unit changed (Product Owner, #459 comment 7213181563); the watch raises no alert for it after a planned stop (#462) |
| 7 | PostgreSQL under Linux 7.0: the release notes' regression without huge pages | `huge_pages` `try`, status `off` (#456); measured both ways here ("PostgreSQL and huge pages") | No difference the rounds could separate; nothing changed, and the Product Owner keeps it so (#464 comment 7264677850) |
| 8 | `sudo` is sudo-rs | The Deployment account is refused | Nothing changed |

The rounds ran kernel `7.0.0-44-generic`, systemd `259.9-0ubuntu0.1`, crun `1.21-1ubuntu3`, conmon
`2.1.13+ds1-2`, netavark `1.16.1-3.1` and passt `0.0~git20260120.386b5f5-1` (part
`B-2cpu-8g/versions`). The stand-in's Caddy (2.11.9) and Tailscale (1.104.7) come from their
projects' own repositories, so they say nothing about Ubuntu's; the host's are the host project's.

## Open questions for the Product Owner (AC7)

From this report:

1. The Production host's size and provider. This report informs the choice and approves neither.

Answered since the report: swap on the Production host, a 2 GB swap file ("Swap"), and huge
pages, none reserved ("PostgreSQL and huge pages"), both as proposed (Product Owner, #464 comment
7264677850).

And AC9: the rehearsal machine is kept, and shut down when not in use
(Product Owner, #464 comment 7264314652). The six-monthly restore rehearsal runs on the Production
host (#461 comment 7217954182 item 3), so the report had recommended removing the machine once #469
had passed there. Instead it stays. After Feature 016 the Product Owner will review whether it
serves as a staging environment; until then it is not adapted for that.
`scripts/rehearsal/vm.sh remove` is not run, so the workstation keeps its copy of the test
authority's certificate with the machine. The Windows computer's hosts-file entries and its trust
of the test authority are still removed at `windows-client-runbook.md` §6 step 1
(`.\client.ps1 -Action RemoveRehearsal`), before #466's hosts entry for the same name;
`.\client.ps1 -Action AddRehearsal` (§3) puts them back if the machine is used from Windows again.

Still open from spec #450 "Open questions", and not changed by this ticket: the Ministry's procedure
and lead time for the DNS record; the real certificate, key and CA bundle, and their expiry; what
the Legacy site's hosting panel can export and redirect; who the second Administrator is; the
data-governance approval for keeping a production set off the host; the resource use on the real
host; and the ESLint gap (#471).

## For the Production host's tickets (AC7)

What this report changes in how they measure:

- **#466** (its AC3: "the startup time and peak memory are recorded"): record the whole machine's
  peak (`MemTotal - MemAvailable`, read every second) beside the application service's `MemoryPeak`,
  since the service's peak includes the page cache its files brought in. Record the host's CPU
  model, its vCPU count and the steal over the first start, which a shared host shows and the
  workstation barely did. Record `swapon --show`, `vm.overcommit_memory`, `vm.swappiness`,
  `vm.nr_hugepages` and PostgreSQL's `huge_pages_status`, against the Product Owner's answers to
  this report's two proposals (a 2 GB swap file, no huge pages reserved; #464 comment
  7264677850). Record the Deployment account's limits as the host sets them
  (`production-host-contract.md` §6), read as this report read the rehearsal machine's: Node's heap
  limit follows a cgroup's memory limit when it is below the machine's memory.
- **#467** (its AC4: "The startup time, the stop time and the peak memory on the host are
  recorded"): set them beside this report's figures and #459's T016 run on the rehearsal machine.
- **#468** (its AC1: "The downtime and the set's size are measured"; its AC8: the retention and the
  recovery targets put to the Product Owner again with the measured figures): the real content's set
  size gives seven sets' disk use, which this report could only estimate. The downtime here was 45.8
  to 61.6 s with 1.0 GB of media.
- **#469** (its AC5: the time from "stores gone" to "ready" against the one-hour target): beside
  #461's 108 s on the rehearsal machine.
- **#470** (the hand-off): spec #450's open question "Resource use on the real host" is answered
  from #466 to #469's figures, with this report's 8 GB figures beside them.

## What the rounds changed on the rehearsal machine

- Four Recovery Sets by hand, one a round, so `~/recovery-sets` still holds seven: the prune removed
  the four oldest.
- `pgbench_464` was created and dropped in each round (`dropdb exit 0`).
- `vm.nr_hugepages` went back to 0 in each round (`huge_pages_status=off`); it was never written to
  a file.
- The administrator account's scratch folder `~/m464` (the samplers, their outputs, the request
  set's script and a copy of the test CA's certificate, 1.5 MB) was removed at 16:02Z, with the
  machine started at its default size for that. Read then: `~/recovery-sets` held seven sets, the
  four newest the rounds', no `pgbench_464` database was left, and `vm.nr_hugepages` was 0.
- The machine was stopped again at 16:03Z, and `vm.sh`'s default size is unchanged.

## What this record does not cover

- A 12 GB machine, any provider's host, or the Production host's disk and network.
- The real content, many visitors, or how memory grows over days of running.
- The host's other systems, its own proxy and its own backup; the stand-in stood in for both.
- Huge pages at more than four clients or more than four vCPUs.
- The Windows client, which this ticket did not use.
