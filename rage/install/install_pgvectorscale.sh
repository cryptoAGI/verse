#!/usr/bin/env bash
# install_pgvectorscale.sh — pgvectorscale (StreamingDiskANN) for the mindX RAGE memory, the proven way.
#
# What it does, in order (each step idempotent — re-run any time; "already" is a success):
#   0. preflight    root/sudo, psql, curl, python3; detect the PostgreSQL major version + arch (Debian/Ubuntu apt only)
#   1. backup       pg_dump -Fc of the vector tables that exist (doc_embeddings, memories) → /var/backups/mindx/
#   2. pgvector     needs ≥ 0.8 — Ubuntu ships 0.6: add the PGDG repo (apt.postgresql.org.sh), install
#                   postgresql-<PG>-pgvector, then ALTER EXTENSION vector UPDATE (or CREATE EXTENSION)
#                   NOTE: PGDG's pgvector pulls PGDG's build of postgresql-<PG> (same minor — no data migration,
#                   one brief restart). Dependents reconnect; the script re-checks them.
#   3. vectorscale  the timescale release .deb for this PG major + arch (pinned PGVS_VERSION, default 0.9.0),
#                   extracted with python3 (the box may have no unzip), apt-installed, CREATE EXTENSION vectorscale
#   4. --index      CREATE INDEX CONCURRENTLY <table>_diskann USING diskann (embedding vector_cosine_ops) on every
#                   table with a fixed-dimension `embedding vector(N)` column (no write lock; SET maintenance_work_mem
#                   in its own -c — CREATE INDEX CONCURRENTLY cannot share a transaction)
#   5. verify       extension versions, index validity, an EXPLAIN proving "Index Scan using *_diskann";
#                   diagnostics → $MINDX_DIR/data/logs/pgvectorscale-install.json (data = logs = memory)
#
# History: the previous script under this name only built pgvector 0.7 from source and bootstrapped an obsolete
# vector(384) schema — it never installed vectorscale (found 2026-08-26 while the prod store ran with NO ANN index
# at all: every RAGE query was a sequential scan over 5.3 GB). It lives on as scripts/legacy/install_pgvector_bootstrap.sh.
#
#   sudo scripts/install_pgvectorscale.sh                 # full run (backup → pgvector ≥0.8 → vectorscale)
#   sudo scripts/install_pgvectorscale.sh --index         # …and build the DiskANN indexes
#   scripts/install_pgvectorscale.sh --check              # read-only report (no sudo needed with a readable DSN)
#   sudo scripts/install_pgvectorscale.sh --dry-run       # print the plan for THIS box, change nothing
#
# Env: MINDX_DB (default mindx) · MINDX_DB_DSN (read-only checks; REQUIRED, no default —
#      the upstream default embedded a live password in the script)
#      PGVS_VERSION (0.9.0) · PGVS_TABLES ("doc_embeddings memories") · BACKUP_DIR (/var/backups/mindx) · MINDX_DIR
set -euo pipefail

DB="${MINDX_DB:-mindx}"
DSN="${MINDX_DB_DSN:?set MINDX_DB_DSN=postgresql://USER:PASSWORD@HOST:5432/DB — this script ships no default credential}"
PGVS_VERSION="${PGVS_VERSION:-0.9.0}"
TABLES="${PGVS_TABLES:-doc_embeddings memories}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/mindx}"
MINDX_DIR="${MINDX_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
DIAG="$MINDX_DIR/data/logs/pgvectorscale-install.json"
CHECK=0; DRY=0; INDEX=0; NOBACKUP=0
for a in "$@"; do case "$a" in --check) CHECK=1;; --dry-run) DRY=1;; --index) INDEX=1;; --no-backup) NOBACKUP=1;; -h|--help) sed -n 2,28p "$0"; exit 0;; *) echo "unknown arg: $a" >&2; exit 2;; esac; done

c_blue='\033[0;34m'; c_green='\033[0;32m'; c_yel='\033[1;33m'; c_red='\033[0;31m'; c_off='\033[0m'
info()  { echo -e "${c_blue}[info]${c_off} $*"; }
ok()    { echo -e "${c_green}[ok]${c_off} $*"; }
warn()  { echo -e "${c_yel}[warn]${c_off} $*"; }
fail()  { echo -e "${c_red}[fail]${c_off} $*" >&2; exit 1; }
run()   { if (( DRY )); then echo "  + $*"; else "$@"; fi; }
psql_ro() { psql "$DSN" -X -tA -c "$1" 2>/dev/null; }                       # unprivileged reads
psql_su() { sudo -u postgres psql -d "$DB" -X -tA -c "$1"; }                # superuser
DIAG_STEPS=()
step() { DIAG_STEPS+=("\"$1\":\"$2\""); }

# ── 0. preflight ──
command -v psql >/dev/null || fail "psql not found"
command -v curl >/dev/null || fail "curl not found"
command -v python3 >/dev/null || fail "python3 not found"
PG_MAJOR="$(psql_ro "show server_version" | cut -d. -f1 || true)"
[[ -n "$PG_MAJOR" ]] || PG_MAJOR="$(pg_lsclusters -h 2>/dev/null | awk 'NR==1{print $1}')"
[[ -n "$PG_MAJOR" ]] || fail "cannot reach PostgreSQL via DSN ($DSN) nor pg_lsclusters"
ARCH="$(dpkg --print-architecture 2>/dev/null || uname -m)"; case "$ARCH" in x86_64) ARCH=amd64;; aarch64) ARCH=arm64;; esac
. /etc/os-release 2>/dev/null || true
VEC_VER="$(psql_ro "select extversion from pg_extension where extname='vector'")"
VS_VER="$(psql_ro "select extversion from pg_extension where extname='vectorscale'")"
VS_AVAIL="$(psql_ro "select default_version from pg_available_extensions where name='vectorscale'")"
info "PostgreSQL $PG_MAJOR on ${PRETTY_NAME:-$(uname -s)} ($ARCH) · db=$DB · vector=${VEC_VER:-none} · vectorscale=${VS_VER:-none}${VS_AVAIL:+ (available $VS_AVAIL)}"

report_indexes() {
  psql_ro "select indexrelid::regclass||' valid='||indisvalid||' '||pg_size_pretty(pg_relation_size(indexrelid)) from pg_index where indexrelid::regclass::text like '%diskann%'" | sed 's/^/    /'
  for t in $TABLES; do
    n="$(psql_ro "select count(*) from $t where embedding is not null" || echo "-")"
    [[ "$n" == "-" ]] && continue
    ann="$(psql_ro "select count(*) from pg_indexes where tablename='$t' and indexdef ~* 'diskann|hnsw|ivfflat'")"
    printf '    %-16s %8s vectors · ANN indexes: %s\n' "$t" "$n" "$ann"
  done
}
if (( CHECK )); then
  echo "  extensions: vector=${VEC_VER:-none} vectorscale=${VS_VER:-none}"; report_indexes
  [[ -n "$VS_VER" ]] && ok "pgvectorscale present" || warn "pgvectorscale NOT installed — run: sudo $0 [--index]"; exit 0
fi
(( DRY )) || [[ "$(id -u)" == "0" ]] || sudo -n true 2>/dev/null || fail "needs root/sudo (use --check for a read-only report)"
command -v apt-get >/dev/null || fail "this installer handles Debian/Ubuntu (apt). Elsewhere: https://github.com/timescale/pgvectorscale/releases → pg$PG_MAJOR package, then CREATE EXTENSION vectorscale"

# ── 1. backup ──
if (( NOBACKUP )); then warn "backup skipped (--no-backup)"; step backup skipped
else
  have=(); for t in $TABLES; do [[ "$(psql_ro "select to_regclass('$t')")" == "$t" ]] && have+=("-t" "$t"); done
  if (( ${#have[@]} )); then
    f="$BACKUP_DIR/vectors-$(date +%Y%m%d-%H%M).dump"
    info "backup → $f  (pg_dump -Fc ${have[*]})"
    run mkdir -p "$BACKUP_DIR"
    if (( ! DRY )); then sudo -u postgres pg_dump -Fc -d "$DB" "${have[@]}" > "$f"; ok "backup $(du -h "$f" | cut -f1) · $(sudo -u postgres pg_restore -l "$f" | grep -c 'TABLE DATA') tables"; fi
    step backup "$f"
  else warn "no vector tables found in $DB — nothing to back up"; step backup none; fi
fi

# ── 2. pgvector ≥ 0.8 ──
vmaj="${VEC_VER%%.*}"; vmin="$(echo "${VEC_VER:-0.0}" | cut -d. -f2)"
if [[ -n "$VEC_VER" && ( "$vmaj" -gt 0 || "$vmin" -ge 8 ) ]]; then ok "pgvector $VEC_VER already ≥ 0.8"; step pgvector "already $VEC_VER"
else
  info "pgvector ${VEC_VER:-none} < 0.8 → PGDG postgresql-$PG_MAJOR-pgvector"
  if [[ -x /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh ]]; then run /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
  else run apt-get install -y -qq postgresql-common && run /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y; fi
  run apt-get update -qq
  (( DRY )) && { echo "  plan:"; apt-get -s install --no-install-recommends "postgresql-$PG_MAJOR-pgvector" 2>/dev/null | grep -E '^(Inst|Remv)' | sed 's/^/    /'; }
  run env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends "postgresql-$PG_MAJOR-pgvector"
  if (( ! DRY )); then
    sleep 3; systemctl is-active --quiet postgresql || fail "postgresql not active after the package upgrade"
    if [[ -n "$VEC_VER" ]]; then psql_su "ALTER EXTENSION vector UPDATE" >/dev/null; else psql_su "CREATE EXTENSION IF NOT EXISTS vector" >/dev/null; fi
    VEC_VER="$(psql_ro "select extversion from pg_extension where extname='vector'")"; ok "pgvector now $VEC_VER"
  fi
  step pgvector "upgraded to ${VEC_VER:-?}"
fi

# ── 3. pgvectorscale ──
if [[ -n "$VS_VER" ]]; then ok "vectorscale $VS_VER already installed"; step vectorscale "already $VS_VER"
else
  if [[ -z "$VS_AVAIL" ]]; then
    url="https://github.com/timescale/pgvectorscale/releases/download/$PGVS_VERSION/pgvectorscale-$PGVS_VERSION-pg$PG_MAJOR-$ARCH.zip"
    info "vectorscale $PGVS_VERSION for pg$PG_MAJOR/$ARCH ← $url"
    tmp="/tmp/pgvectorscale-$PGVS_VERSION"; run rm -rf "$tmp"; run mkdir -p "$tmp"
    run curl -fsSL -o "$tmp/pgvs.zip" "$url"
    run python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$tmp/pgvs.zip" "$tmp"
    if (( ! DRY )); then
      deb="$(ls "$tmp"/*.deb | grep -v dbgsym | head -1)"; [[ -n "$deb" ]] || fail "no .deb in the release zip"
      DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "$deb" >/dev/null
    else echo "  + apt-get install -y ./pgvectorscale-postgresql-${PG_MAJOR}_${PGVS_VERSION}-Linux_$ARCH.deb"; fi
  else info "vectorscale $VS_AVAIL already on the system, extension not created yet"; fi
  run sudo -u postgres psql -d "$DB" -X -c "CREATE EXTENSION IF NOT EXISTS vectorscale CASCADE"
  (( DRY )) || { VS_VER="$(psql_ro "select extversion from pg_extension where extname='vectorscale'")"; [[ -n "$VS_VER" ]] || fail "CREATE EXTENSION vectorscale did not take"; ok "vectorscale $VS_VER created in $DB"; }
  step vectorscale "installed ${VS_VER:-$PGVS_VERSION}"
fi

# ── 4. DiskANN indexes ──
if (( INDEX )); then
  for t in $TABLES; do
    [[ "$(psql_ro "select to_regclass('$t')")" == "$t" ]] || { warn "$t: no such table"; continue; }
    dims="$(psql_ro "select atttypmod from pg_attribute a join pg_class c on a.attrelid=c.oid where c.relname='$t' and a.attname='embedding'")"
    [[ -n "$dims" && "$dims" -gt 0 ]] || { warn "$t: no fixed-dimension embedding column — DiskANN needs vector(N)"; continue; }
    if [[ "$(psql_ro "select indisvalid from pg_index where indexrelid::regclass::text='${t}_diskann'")" == "t" ]]; then ok "${t}_diskann already valid"; step "index_$t" already; continue; fi
    n="$(psql_ro "select count(*) from $t where embedding is not null")"
    info "$t: building ${t}_diskann over $n vectors (vector($dims), cosine, CONCURRENTLY — no write lock)"
    if (( ! DRY )); then
      sudo -u postgres psql -d "$DB" -X -c "SET maintenance_work_mem='1GB'" -c "CREATE INDEX CONCURRENTLY IF NOT EXISTS ${t}_diskann ON $t USING diskann (embedding vector_cosine_ops)" | grep -E 'NOTICE|CREATE' | sed 's/^/    /' || true
      [[ "$(psql_ro "select indisvalid from pg_index where indexrelid::regclass::text='${t}_diskann'")" == "t" ]] || fail "${t}_diskann is not valid (a failed CONCURRENTLY build leaves an invalid index — DROP INDEX ${t}_diskann and re-run)"
      ok "${t}_diskann valid · $(psql_ro "select pg_size_pretty(pg_relation_size('${t}_diskann'))")"
    fi
    step "index_$t" built
  done
else info "indexes not requested (--index builds <table>_diskann for: $TABLES)"; fi

# ── 5. verify + diagnostics ──
(( DRY )) && { ok "dry run — nothing changed"; exit 0; }
echo "  extensions: vector=${VEC_VER:-none} vectorscale=${VS_VER:-none}"; report_indexes
for t in $TABLES; do
  [[ "$(psql_ro "select indisvalid from pg_index where indexrelid::regclass::text='${t}_diskann'")" == "t" ]] || continue
  v="$(psql_ro "select embedding::text from $t where embedding is not null limit 1")"
  plan="$(psql "$DSN" -X -tA -c "EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON) SELECT 1 FROM $t ORDER BY embedding <=> '$v'::vector LIMIT 5" 2>/dev/null | grep -E 'Index Scan|Seq Scan|Execution Time' | tr -s ' ' | tr '\n' ';')"
  echo "    $t: $plan"
done
mkdir -p "$(dirname "$DIAG")" 2>/dev/null || true
printf '{"kind":"pgvectorscale-install","when":"%s","host":"%s","pg":"%s","vector":"%s","vectorscale":"%s","steps":{%s}}\n' \
  "$(date -u +%FT%TZ)" "$(hostname)" "$PG_MAJOR" "${VEC_VER:-}" "${VS_VER:-}" "$(IFS=,; echo "${DIAG_STEPS[*]}")" > "$DIAG" 2>/dev/null && chown "$(stat -c %U "$MINDX_DIR")" "$DIAG" 2>/dev/null || true
ok "done — diagnostics $DIAG · dependents: $(curl -s -m 5 -o /dev/null -w 'mindx /health %{http_code}' http://127.0.0.1:8000/health 2>/dev/null || echo 'mindx not on :8000')"
