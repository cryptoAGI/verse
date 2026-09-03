#!/usr/bin/env bash
#
# tools/sync-from-live.sh — refresh www/ from the live deltaverse.pythai.net
# docroot, with a concurrent-change guard that aborts rather than clobbers.
#
# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Professor Codephreak / PYTHAI / AgenticPlace
#
# ---------------------------------------------------------------------------
# WHY THE GUARD EXISTS
#
# www/ is a mirror of a filesystem that other processes write to. A deploy can
# land while rsync is halfway through, and a person can edit a mirrored file in
# the repo between one sync and the next. Both failure modes are silent:
#
#   1. CLOBBER. You fix a typo in www/map.html, then sync. rsync overwrites it
#      with live and your fix is gone with no message. Or worse: live also
#      changed, and now you cannot tell whether the file you have is your edit,
#      their deploy, or a lost merge.
#
#   2. TORN SNAPSHOT. A deploy stamps ?v= into eight pages while rsync is
#      copying. You capture four old and four new. Nothing errors. The mirror
#      is internally inconsistent and nobody finds out until a page breaks.
#
# So: hash before, hash after, and compare three ways against a recorded
# baseline. A file where BOTH the local copy and live have moved off the
# baseline is a genuine conflict and this script REFUSES TO RUN. It does not
# guess, and it does not overwrite anything after it has found a conflict.
#
# ---------------------------------------------------------------------------
# USAGE
#
#   tools/sync-from-live.sh --record        take/refresh the baseline manifest
#   tools/sync-from-live.sh --check         guards only; no transfer
#   tools/sync-from-live.sh --dry-run       guards + rsync -n
#   tools/sync-from-live.sh                 guards, then sync, then re-baseline
#   tools/sync-from-live.sh --full-verify   md5 every file on both sides (slow)
#   tools/sync-from-live.sh --force         proceed past conflicts (LAST RESORT)
#
# Environment overrides:
#   LIVE_HOST   default root@168.231.126.58
#   LIVE_ROOT   default /home/deltaverse/www
#   SSH_OPTS    extra ssh flags
# ---------------------------------------------------------------------------

set -Eeuo pipefail

LIVE_HOST="${LIVE_HOST:-root@168.231.126.58}"
LIVE_ROOT="${LIVE_ROOT:-/home/deltaverse/www}"
SSH_OPTS="${SSH_OPTS:-}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL_ROOT="$REPO_ROOT/www"
BASELINE="$REPO_ROOT/.sync-baseline.md5"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/verse-sync.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

MODE="sync"
FULL_VERIFY=0
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --record)      MODE="record" ;;
    --check)       MODE="check" ;;
    --dry-run|-n)  MODE="dry-run" ;;
    --full-verify) FULL_VERIFY=1 ;;
    --force)       FORCE=1 ;;
    -h|--help)     sed -n '1,45p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "unknown argument: $arg" >&2; exit 2 ;;
  esac
done

say()  { printf '  %s\n' "$*"; }
head_() { printf '\n== %s\n' "$*"; }
die()  { printf '\nABORT: %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------------------
# EXCLUDES
#
# Deliberately minimal. This repository ships the docroot RAW — 758M, no LFS,
# no size-based exclusions. Only two categories are dropped:
#
#   (a) *.bak.* — the settled exclusion. 14 such files exist on the live
#       docroot and are editor/deploy residue, not served content.
#   (b) credential and machine-state classes. The mirror scan found the live
#       docroot free of every one of these. They are here because a docroot is
#       a live filesystem and the next sync is not this sync.
#
# Nothing is excluded for being big. coinlogos/ (697M) and audio/ (27M) ship.
# ---------------------------------------------------------------------------
EXCLUDES=(
  --exclude='*.bak'
  --exclude='*.bak.*'
  --exclude='*~'
  --exclude='.git/'
  --exclude='.git'
  --exclude='.env'
  --exclude='.env.*'
  --exclude='*.pem'
  --exclude='*.key'
  --exclude='*.p12'
  --exclude='id_rsa*'
  --exclude='id_ed25519*'
  --exclude='.htpasswd'
  --exclude='.htaccess'
  --exclude='secrets.json'
  --exclude='*.log'
  --exclude='*.swp'
  --exclude='.DS_Store'
  --exclude='.nfs*'
  --exclude='lost+found/'
)

# Files whose bytes are the application. Hashed on every run for the
# quiescence check; coinlogos/ is skipped there because md5-ing 697M twice a
# sync costs minutes and that tree is append-only.
CODE_FIND='find . -type f \( -name "*.html" -o -name "*.js" -o -name "*.mjs" \
  -o -name "*.wjs" -o -name "*.css" -o -name "*.json" -o -name "*.xml" \
  -o -name "*.txt" -o -name "*.py" \) -not -path "./coinlogos/*"'

md5_local() { # md5_local <root> <find-expr> -> "hash  relpath" sorted
  ( cd "$1" && eval "$2" -print0 \
      | sort -z \
      | xargs -0 -r md5sum 2>/dev/null \
      | sed 's|  \./|  |' )
}
md5_remote() {
  # shellcheck disable=SC2029
  ssh $SSH_OPTS "$LIVE_HOST" \
    "cd '$LIVE_ROOT' && $1 -print0 | sort -z | xargs -0 -r md5sum 2>/dev/null | sed 's|  \./|  |'"
}

need() { command -v "$1" >/dev/null 2>&1 || die "required command not found: $1"; }
need rsync; need ssh; need md5sum; need awk; need comm

[ -d "$LOCAL_ROOT" ] || die "$LOCAL_ROOT does not exist. Run --record from a repo with www/ present."

head_ "target"
say "live   $LIVE_HOST:$LIVE_ROOT"
say "local  $LOCAL_ROOT"
say "mode   $MODE${FULL_VERIFY:+ (full-verify)}"

ssh $SSH_OPTS -o BatchMode=yes "$LIVE_HOST" "test -d '$LIVE_ROOT'" \
  || die "cannot reach $LIVE_HOST or $LIVE_ROOT is not a directory."

FIND_EXPR="$CODE_FIND"
if [ "$FULL_VERIFY" -eq 1 ] || [ "$MODE" = "record" ]; then
  FIND_EXPR='find . -type f'
fi

# ---------------------------------------------------------------------------
# --record: write the baseline. This is the guard's memory. Without it in git,
# a fresh clone cannot tell a local edit from a live deploy, and the guard
# degrades to "overwrite and hope" — which is the thing it exists to prevent.
# ---------------------------------------------------------------------------
if [ "$MODE" = "record" ]; then
  head_ "recording baseline (md5 of every file on live — this takes minutes)"
  md5_remote 'find . -type f' > "$WORK/live.md5"
  n=$(wc -l < "$WORK/live.md5")
  say "$n files hashed"
  { echo "# verse mirror baseline"
    echo "# source: $LIVE_HOST:$LIVE_ROOT"
    echo "# taken:  $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "# files:  $n"
    cat "$WORK/live.md5"
  } > "$BASELINE"
  say "wrote $BASELINE"
  say "commit it — the guard is only as good as the baseline in git."
  exit 0
fi

[ -f "$BASELINE" ] || die "no baseline at $BASELINE. Run: $0 --record"
grep -v '^#' "$BASELINE" | sort -k2 > "$WORK/base.md5"
say "baseline $(wc -l < "$WORK/base.md5") entries, taken $(awk '/^# taken:/{print $3}' "$BASELINE")"

# ---------------------------------------------------------------------------
# GUARD 1 — three-way concurrent-change check.
#
#   local == baseline, live != baseline   -> live moved. Normal. Sync it.
#   local != baseline, live == baseline   -> we edited. rsync would clobber.
#   local != baseline, live != baseline   -> CONFLICT. Both moved. Abort.
# ---------------------------------------------------------------------------
head_ "guard 1/2 — concurrent-change check"
md5_remote "$FIND_EXPR"          | sort -k2 > "$WORK/live1.md5"
md5_local "$LOCAL_ROOT" "$FIND_EXPR" | sort -k2 > "$WORK/local.md5"

join_state() { awk 'NR==FNR{h[$2]=$1;next}{print $2"\t"(($2 in h)?(h[$2]==$1?"same":"moved"):"absent")}' "$1" "$2"; }
join_state "$WORK/base.md5" "$WORK/live1.md5"  | sort -t "$(printf '\t')" -k1,1 > "$WORK/live.state"
join_state "$WORK/base.md5" "$WORK/local.md5"  | sort -t "$(printf '\t')" -k1,1 > "$WORK/local.state"

join -t "$(printf '\t')" "$WORK/local.state" "$WORK/live.state" > "$WORK/joined" || true
awk -F'\t' '$2!="same" && $3!="same" && $2!="absent" {print $1}' "$WORK/joined" > "$WORK/conflicts"
awk -F'\t' '$2!="same" && $2!="absent" && $3=="same" {print $1}' "$WORK/joined" > "$WORK/local_only"
awk -F'\t' '$2=="same" && $3!="same" {print $1}' "$WORK/joined" > "$WORK/live_only"

nc=$(wc -l < "$WORK/conflicts"); nl=$(wc -l < "$WORK/local_only"); nv=$(wc -l < "$WORK/live_only")
say "live moved since baseline : $nv"
say "locally edited            : $nl"
say "CONFLICTS (both moved)    : $nc"

if [ "$nl" -gt 0 ]; then
  printf '\n  these differ locally from the baseline and would be OVERWRITTEN:\n'
  sed 's/^/    /' "$WORK/local_only" | head -40
  [ "$nl" -gt 40 ] && say "    ... and $((nl-40)) more"
fi

if [ "$nc" -gt 0 ]; then
  printf '\n  CONFLICTED — changed locally AND on live since the baseline:\n'
  sed 's/^/    /' "$WORK/conflicts" | head -40
  [ "$nc" -gt 40 ] && say "    ... and $((nc-40)) more"
  if [ "$FORCE" -eq 1 ]; then
    printf '\n  --force given: proceeding. Local versions of the above are LOST.\n'
  else
    die "concurrent change. Nothing has been transferred.
       Resolve by hand, then re-run — or re-run with --force to take live
       and discard the local versions listed above.
       Diff one with:
         ssh $LIVE_HOST cat $LIVE_ROOT/<path> | diff - $LOCAL_ROOT/<path>"
  fi
fi
[ "$nc" -eq 0 ] && [ "$nl" -eq 0 ] && say "clean — no local edits, nothing to lose."

if [ "$MODE" = "check" ]; then
  head_ "check complete (no transfer requested)"
  exit 0
fi

# ---------------------------------------------------------------------------
# TRANSFER
# ---------------------------------------------------------------------------
RSYNC_FLAGS=(-a --delete --human-readable --info=stats2 --partial-dir=.rsync-partial)
[ "$MODE" = "dry-run" ] && RSYNC_FLAGS+=(-n -v)

head_ "rsync"
rsync "${RSYNC_FLAGS[@]}" "${EXCLUDES[@]}" \
      -e "ssh $SSH_OPTS" \
      "$LIVE_HOST:$LIVE_ROOT/" "$LOCAL_ROOT/" \
  | tee "$WORK/rsync.out"

if [ "$MODE" = "dry-run" ]; then
  head_ "dry run complete — nothing written"
  exit 0
fi

# ---------------------------------------------------------------------------
# GUARD 2 — quiescence. Hash the code surface again. If it moved while rsync
# was running, a deploy landed mid-transfer and www/ is now a torn snapshot:
# some files from before the deploy, some from after. Nothing errored; that is
# precisely why this check has to exist.
# ---------------------------------------------------------------------------
head_ "guard 2/2 — quiescence check"
md5_remote "$CODE_FIND" | sort -k2 > "$WORK/live2.md5"
md5_remote_pre="$WORK/live1.md5"
if [ "$FULL_VERIFY" -eq 1 ]; then
  grep -E '\.(html|js|mjs|wjs|css|json|xml|txt|py)$' "$WORK/live1.md5" \
    | grep -v '  coinlogos/' | sort -k2 > "$WORK/live1.code.md5" || true
  md5_remote_pre="$WORK/live1.code.md5"
fi

if ! diff -q "$md5_remote_pre" "$WORK/live2.md5" >/dev/null 2>&1; then
  printf '\n  live changed DURING the transfer:\n'
  diff "$md5_remote_pre" "$WORK/live2.md5" | grep -E '^[<>]' | awk '{print "    "$3}' | sort -u | head -30
  die "torn snapshot. www/ mixes pre- and post-deploy files.
       Re-run once the deploy has settled; the baseline was NOT advanced,
       so the next run compares against the same known-good point."
fi
say "live quiescent through the transfer"

# ---------------------------------------------------------------------------
# RE-BASELINE — only ever after both guards pass. Advancing the baseline over
# a torn or conflicted sync would launder the problem into the guard's memory.
# ---------------------------------------------------------------------------
head_ "advancing baseline"
md5_remote 'find . -type f' > "$WORK/final.md5"
n=$(wc -l < "$WORK/final.md5")
{ echo "# verse mirror baseline"
  echo "# source: $LIVE_HOST:$LIVE_ROOT"
  echo "# taken:  $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "# files:  $n"
  cat "$WORK/final.md5"
} > "$BASELINE"
say "$n files; wrote $BASELINE"

head_ "local state"
say "files    $(find "$LOCAL_ROOT" -type f | wc -l)"
say "bytes    $(du -sb "$LOCAL_ROOT" | cut -f1)"
say "stray    $(find "$LOCAL_ROOT" -name '*.bak*' | wc -l) *.bak* (expected 0)"

cat <<'NEXT'

next:
  git add -A www/ .sync-baseline.md5
  git status --short www/ | head
  git ls-files --others --ignored --exclude-standard -- www/ | wc -l   # expect 0
  git commit -m "mirror: refresh www/ from live"

The baseline is part of the commit. A refresh that does not commit it leaves
the next operator guarding against a stale point.
NEXT
