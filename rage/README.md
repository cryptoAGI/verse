# rage/ — RAGE ingest for pgvectorscale

**MIT.** See `rage/LICENSE`. This directory is the server side of
cryptoAGI/verse: the code that turns files into rows in a PostgreSQL vector
store, and the code that stands that store up. Nothing here is downloaded by a
browser. (The client side is `www/`, which is dual
`Apache-2.0 OR GPL-3.0-or-later` — different rule, different zone, stated in the
repo root `README.md`.)

Upstream: `https://github.com/AgenticPlace/mindX.git`. This is an **extract**,
not a fork — see `design-ingest.md` for exactly what was copied, what was
shimmed, and what was cut at the boundary.

---

## What it does

Walks a corpus, chunks each document by words, embeds each chunk to a 1024-float
vector, and upserts it into one table:

```
doc_embeddings(doc_name TEXT, chunk_idx INT, text_content TEXT, embedding vector(1024))
PRIMARY KEY (doc_name, chunk_idx)
```

`doc_name` for the DeltaVerse corpus is `deltaverse/<tier>/<relpath>`, where
`<tier>` comes from `corpus/docs-access.json` — the OVERLORD ladder
(`app` / `member` / `deployer` / `shadow-overlord` / `overlord`) rides into
retrieval metadata, and anything unclassified defaults to `overlord`, i.e.
locked. Machine data lands as `deltaverse/data/<deploy|live>/<file>`.

The upsert key is the primary key, so **every ingestor is re-runnable**. Running
one twice is maintenance, not duplication.

---

## Layout

```
rage/
├── schema/doc_embeddings.sql   the store as one file — table, both index paths,
│                               the real upsert/prune/read statements, verify
├── ingest/
│   ├── ingest_deltaverse_docs.py   the DeltaVerse corpus ingestor (start here)
│   ├── ingest_reference_docs.py    sha256 checkpoints + PDF + the THOT ladder
│   ├── embed_docs.py               plain recursive docs/**/*.md backfill
│   └── migrate_to_pgvector.py      a PATTERN, not a tool — see "Known gaps"
├── store/
│   ├── memory_pgvector.py      pool, embed cascade, chunker, upsert, search
│   ├── ingest_log.py           JSONL sidecar (replaces the mindX MemoryAgent)
│   └── util/{logging_config,reference_corpus}.py
├── install/install_pgvectorscale.sh
├── corpus/{docs-access.json, docs-map.mjs, rage-ingest.example.json}
├── docs/                       seven operational docs from mindX/docs/rage/
├── tests/test_doc_embeddings_orphan_prune.py
└── requirements.txt
```

---

## 1. Install

### 1.1 PostgreSQL + pgvector + pgvectorscale

```bash
sudo rage/install/install_pgvectorscale.sh --check     # read-only, no sudo needed
sudo rage/install/install_pgvectorscale.sh             # backup → pgvector ≥0.8 → vectorscale
sudo rage/install/install_pgvectorscale.sh --index     # …and build the DiskANN indexes
sudo rage/install/install_pgvectorscale.sh --dry-run   # print the plan for THIS box, change nothing
```

163 lines of bash, no Python imports, every step idempotent — "already" is a
success. In order:

0. **preflight** — root/sudo, `psql`, `curl`, `python3`; detects the PostgreSQL
   major version and the dpkg architecture. Debian/Ubuntu apt only; elsewhere it
   tells you to fetch the release for your PG major by hand.
1. **backup** — `pg_dump -Fc` of whatever vector tables exist, into
   `/var/backups/mindx` (override with `BACKUP_DIR`). Skip with `--no-backup`.
2. **pgvector ≥ 0.8** — Ubuntu ships 0.6. Adds the PGDG repo, installs
   `postgresql-<PG>-pgvector`, then `ALTER EXTENSION vector UPDATE`. PGDG's
   package pulls PGDG's build of `postgresql-<PG>` at the same minor: no data
   migration, one brief restart.
3. **vectorscale** — downloads the pinned Timescale release
   (`PGVS_VERSION`, default `0.9.0`) for your PG major and arch, extracts it
   with `python3` because the box may have no `unzip`, apt-installs the `.deb`,
   then `CREATE EXTENSION vectorscale CASCADE`.
4. **`--index`** — `CREATE INDEX CONCURRENTLY <table>_diskann USING diskann
   (embedding vector_cosine_ops)` on every table with a fixed-dimension
   `embedding vector(N)` column. No write lock. `maintenance_work_mem` is set in
   its own `-c` because `CREATE INDEX CONCURRENTLY` cannot share a transaction.
5. **verify** — extension versions, index validity, and an
   `EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON)` that proves
   `Index Scan using *_diskann`. Diagnostics → `rage/data/logs/pgvectorscale-install.json`.

> **The script fetches, it does not vendor.** It curls
> `apt.postgresql.org.sh` and the Timescale `.deb` at run time; no pgvector or
> pgvectorscale source enters this repo. That means the database layer carries
> **no redistribution obligation at all** — do not hunt for a licence that was
> never owed. It is also a departure from the site-side no-CDN posture, named
> here rather than left to be discovered.

**It is optional.** Everything below works without it, on HNSW. See §5.

### 1.2 The schema

```bash
psql "$RAGE_DB_DSN" -v ON_ERROR_STOP=1 -f rage/schema/doc_embeddings.sql
```

Also optional: `ingest_deltaverse_docs.py` runs the equivalent itself at every
start (`ensure_schema`, lines 87-107), so a first run bootstraps an empty
database unaided. The `.sql` exists so the store can be read and reviewed
without reading Python — it is the only place the DDL exists as SQL, upstream
included.

### 1.3 Python

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r rage/requirements.txt      # asyncpg, aiohttp, pypdf — three packages
```

`pypdf` is needed only by `ingest_reference_docs.py`'s PDF leg, and it is
imported inside the function (`extract_pdf_text`) so markdown-only runs never
touch it.

### 1.4 An embedding backend

One of these, in order of least effort:

| | how | speed |
|---|---|---|
| **HuggingFace** | `export HF_TOKEN=…` — nothing to install | network-bound |
| **Ollama** | `ollama pull bge-m3` | ~57 s/chunk on 2 cores; see §6 |
| **vLLM** | serve any 1024-dim embed model, set `VLLM_EMBED_URL` | fast, batched |

**Whatever you pick must return 1024 dimensions.** The column is
`vector(1024)`, and embeddings from different models share no vector space —
mixing them silently poisons every future similarity search. The code refuses to
auto-substitute for exactly this reason and shouts once, at ERROR level, if the
configured model is not present.

---

## 2. Configure

Every setting is an environment variable. **There are no credentials in this
repo** — no DSN, no password, no role, no token, anywhere.

| variable | default | what |
|---|---|---|
| `RAGE_DB_DSN` | `postgresql://localhost:5432/rage` | **required in practice.** The default carries no user and no password: it works only under local peer/ident auth or `~/.pgpass`, so a misconfigured box fails to connect rather than succeeding on a shipped secret. |
| `RAGE_EMBED_MODEL` | `bge-m3` | one of `bge-m3`, `mxbai-embed-large` (both 1024-dim, both in-schema), `nomic-embed-text` (768), `all-minilm` (384) |
| `VLLM_EMBED_URL` | `http://localhost:8001` | leg 1 — OpenAI-compatible `/v1/embeddings` |
| `HF_TOKEN` | unset | leg 3 — HuggingFace Inference `feature-extraction` |
| `HF_EMBED_URL` | `https://router.huggingface.co/hf-inference/models` | |
| `DELTAVERSE_ROOT` | `<repo>/www` | the corpus root the DeltaVerse ingestor walks |
| `RAGE_EMBED_TIMEOUT_S` | `180` | per-embed client timeout. Do not lower it — see §6 |
| `RAGE_EMBED_MAX_CHARS` | from the model (bge-m3: 4000) | the single truncation choke point |
| `RAGE_VLLM_EMBED_COOLDOWN_S` | `600` | how long a dead vLLM endpoint is skipped |
| `RAGE_EMBED_TRICKLE_S` | `10` | the starvation floor |

Ollama's endpoint is `http://localhost:11434`, fixed in the module.

```bash
export RAGE_DB_DSN='postgresql://rage@localhost:5432/rage'   # password via ~/.pgpass
export RAGE_EMBED_MODEL=bge-m3
```

---

## 3. Run

```bash
python rage/ingest/ingest_deltaverse_docs.py --check          # report only, no ingestion
python rage/ingest/ingest_deltaverse_docs.py --interactive    # a full supervised run
python rage/ingest/ingest_deltaverse_docs.py --interactive --resume
python rage/ingest/ingest_deltaverse_docs.py --docs-only      # skip the /data JSON surfaces
```

**Flags, exactly as implemented:**

- **`--check`** — diagnostics only. Ensures the schema (so it still reports which
  index backend you have), then prints per-tier counts and the store total, and
  exits `0`. Never embeds, never needs an embedding backend. **Run this first.**
- **`--resume`** — skip surfaces already embedded. Off by default, which means
  the default is a full re-embed. Turn it on for any second run:
  the source comment is blunt about why — *"CPU embeds cost ~1 min/chunk — never
  re-grind good work."* It queries
  `SELECT DISTINCT doc_name FROM doc_embeddings WHERE doc_name LIKE 'deltaverse/%'`
  and records `{"already_embedded": n, "skipped": m}` in the diagnostics.
- **`--interactive`** — operator-supervised backfill; bypasses the CPU-throttle
  gate. In this extract the resource governor is cut, so the flag's remaining
  effect is to mark the run `"interactive": true` in the diagnostics and to
  bypass the trickle floor. Harmless to pass; honest to record.
- **`--docs-only`** — markdown only, no `deploy/*.json` / `live/**/*.json`.

The other two ingestors:

```bash
python rage/ingest/embed_docs.py                    # recursive docs/**/*.md, public only
python rage/ingest/ingest_reference_docs.py --dry-run
python rage/ingest/ingest_reference_docs.py --aggressive --chunk-start 256
```

`ingest_reference_docs.py` is the capable one: a sha256 manifest at
`data/reference_corpus_manifest.json` that checkpoints after **every** document
(so a kill loses at most one), PDF extraction skipped when a markdown twin of
the same stem exists, and the **THOT ladder** — chunk sizes are powers of two
from 8 to 8192, and a failed embed drops a rung rather than failing every chunk
of a large document at an oversized window. `--chunk-start` defaults to 256, not
512, because 512 overflows `mxbai-embed-large` on code-dense text.

It also honours the gate in `store/util/reference_corpus.py`: the private
prefixes `operations/`, `blockchain/`, `publications/pdf/` are ingested by this
script *only*, so they land with a prefix the public read path excludes in SQL.
`embed_docs.py` skips them.

### Reading

```bash
python - <<'PY'
import asyncio
from rage.store.memory_pgvector import semantic_search_docs, PRIVATE_DOC_PREFIXES
async def main():
    for r in await semantic_search_docs("the substrate of the changing story", top_k=5,
                                        exclude_doc_prefixes=list(PRIVATE_DOC_PREFIXES)):
        print(f"{r['similarity']:.4f}  {r['doc']}#{r['chunk']}")
asyncio.run(main())
PY
```

Pass the exclusions **into** the call. The filter runs in SQL; applying it to the
results afterwards lets private chunks displace public ones inside `top_k`
before you ever see them.

---

## 4. Diagnostics

Every run prints a header, progress every 20 surfaces, and a summary:

```
embed model OK — 1024 dims · backend pgvectorscale · index diskann (StreamingDiskANN)
maintaining 221 DeltaVerse surfaces in RAGE…
  20/221 · 84 chunks · 1503s
  ...
diagnostics → /path/to/www/live/rage-ingest.json

RAGE maintenance: 221 surfaces · 812 chunks · 0 failures · 15203.4s · pgvectorscale/diskann
```

`--check` prints instead:

```
backend: pgvector · index: hnsw (pgvector) · dims: 1024
  deltaverse/app: 5 docs · 18 chunks
  deltaverse/deployer: 60 docs · 240 chunks
  ...
  store total: 812 chunks
```

And the same content is written as JSON to
`$DELTAVERSE_ROOT/live/rage-ingest.json`, so the site can display the health of
its own memory. The shape, with a real example at
`corpus/rage-ingest.example.json`:

| field | meaning |
|---|---|
| `dims` | `SCHEMA_EMBED_DIMS`, always 1024 |
| `backend` | `"pgvectorscale"` or `"pgvector"` |
| `index` | `"diskann (StreamingDiskANN)"`, `"hnsw (pgvector)"`, or `"none (<error>)"` |
| `vectorscale` | present **only on the degraded path**: the exception class plus the remedy |
| `tiers` | per-OVERLORD-tier surface counts |
| `kinds` | `{"doc": n, "data": m}` |
| `files`, `chunks` | surfaces processed, chunks stored |
| `failures[]` | `{"doc": …, "why": …}` — `"0 chunks embedded"` or `"<ExcType>: <msg>"` |
| `resumed` | `{"already_embedded", "skipped"}`, only with `--resume` |
| `seconds`, `ok` | wall clock; `ok` is `failures == []` |

Exit codes: `0` clean, `1` no pool or no embedding backend, `2` completed with
failures.

> **`corpus/rage-ingest.example.json` is a real run, and it mostly failed.**
> 221 files, **72** chunks, 16,447 seconds, `ok: false`, 149 `failures[]` almost
> all `"0 chunks embedded"`, on `pgvector` / `hnsw`. It ships as the
> **diagnostics schema** and as honest evidence that the degradation path works
> — not as a picture of a healthy store. Do not read it as a benchmark.

The installer writes its own record to
`rage/data/logs/pgvectorscale-install.json`:
`{"kind":"pgvectorscale-install","when":…,"host":…,"pg":…,"vector":…,"vectorscale":…,"steps":{…}}`.

---

## 5. DiskANN or HNSW — and which one you got

The contract: **vectorscale present ⇒ DiskANN; absent ⇒ HNSW; and the run
reports which.**

It is implemented in `rage/ingest_deltaverse_docs.py`, `ensure_schema()`,
lines 87-107. `CREATE EXTENSION vectorscale` is attempted; if it raises —
asyncpg surfaces PostgreSQL's SQLSTATE `0A000` as `FeatureNotSupportedError` —
the run sets `backend: "pgvector"`, writes
`"unavailable (FeatureNotSupportedError) — run scripts/install_pgvectorscale.sh for DiskANN"`
into the diagnostics, and builds `doc_embeddings_hnsw` instead of
`doc_embeddings_diskann`. Both use `vector_cosine_ops`, because every query in
the pipeline uses the `<=>` cosine operator; an index built with another opclass
is silently unused.

**It degrades, it does not fail.** A box without pgvectorscale ingests
normally; the only thing lost is the ANN backend.

To find out what you actually have:

```bash
python rage/ingest/ingest_deltaverse_docs.py --check
sudo rage/install/install_pgvectorscale.sh --check
```

and to prove the planner is really using it — an index existing is not the same
as an index being used:

```sql
EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON)
SELECT 1 FROM doc_embeddings
 ORDER BY embedding <=> (SELECT embedding FROM doc_embeddings WHERE embedding IS NOT NULL LIMIT 1)
 LIMIT 5;
```

`Seq Scan` means you have no working ANN index. That is not hypothetical: the
installer's own header records finding the production store in exactly that
state on 2026-08-26 — *"every RAGE query was a sequential scan over 5.3 GB."*

A failed `CREATE INDEX CONCURRENTLY` leaves an **invalid** index behind:

```sql
SELECT indexrelid::regclass, indisvalid FROM pg_index WHERE indrelid='doc_embeddings'::regclass;
-- 'f' → DROP INDEX doc_embeddings_diskann; then re-run with --index
```

---

## 6. How long this takes — read before you start

**A CPU embed of one chunk takes about a minute.** Measured, not estimated, and
written into the source twice: *"bge-m3 ~57s/chunk on a 2-core box"* and
*"bge-m3 (566M, F16) takes ~57s for a 500-word chunk; mxbai ~15-40s under
load."* The client timeout is 180 s for that reason — an earlier 30 s ceiling
was **shorter than a real CPU embed**, so every over-budget embed died as a
`TimeoutError` and a whole corpus silently never landed.

Concretely: the DeltaVerse corpus is 221 surfaces (124 docs + 97 data files), a
typical doc is several 512-word chunks, and **a full CPU run is hours.** The
last recorded one was 4 h 34 m.

**This is a documented property of the ingestor, not a bug.** It is why
`--resume` exists, why the manifest in `ingest_reference_docs.py` checkpoints
after every document, and why `--check` exists as a zero-cost way to see the
store without touching the embedder. Plan accordingly: run it under `nohup` or
`tmux`, expect it to take the afternoon, and re-run with `--resume`.

To make it fast: a GPU behind vLLM; or `HF_TOKEN` and let leg 3 carry it; or
`RAGE_EMBED_MODEL=mxbai-embed-large`, which is 15-40 s/chunk and stays inside
`vector(1024)` — at the cost of a 512-token window and a full re-embed, since
you cannot mix two models in one vector space.

**If nothing embeds at all**, the first thing to check is whether the model is
actually pulled. The preflight says so once, loudly:

```
EMBED MODEL MISSING: 'bge-m3' is the active embed model but Ollama does not have it
(present: …). Every embed will 404 and memory will STOP GROWING. Remedy: either
`ollama pull bge-m3`, or set RAGE_EMBED_MODEL to a model that is present AND
matches the 1024-dim schema. Do not mix embed models in one vector space.
```

Per-embed failures are rolled up into one WARNING per 60 s naming every leg's
status — `vLLM=… ollama=… hf=…` — rather than one line per call.

---

## 7. Tests

```bash
python -m pytest rage/tests/ -v
```

One test, and it is the right one: `test_doc_embeddings_orphan_prune.py` covers
the tail-orphan behaviour — re-chunking a document *smaller* must delete rows at
`chunk_idx >= len(chunks)`, and a run that stored nothing must **not** prune,
because a dead embedding backend is no evidence about a document's true shape.
It skips rather than fails when PostgreSQL is unreachable.

This is the only test of this pipeline that exists, upstream included. Said
plainly so the coverage is not overestimated.

---

## 8. Known gaps

Absences, stated rather than filled:

- **`migrate_to_pgvector.py` is a pattern, not a tool.** It converts
  file-based JSON/JSONL into rows — `data/memory/stm/**/*.memory.json` →
  `memories`, `beliefs.json` → `beliefs`, `godel_choices.jsonl` →
  `godel_choices`, `agent_map.json` → `agents`, with `ON CONFLICT DO NOTHING`
  for append-only sources and upserts for keyed ones. **All four target tables
  have no DDL** — not here and not upstream. It will fail with
  `relation "memories" does not exist`. It ships because the conversion shape is
  worth reading; it does not ship as something that runs.
- **No `memories` table.** Same reason. The only `CREATE TABLE memories` in
  upstream is a superseded legacy bootstrap that targets a *different* database,
  has no `embedding` column at all, and pins `vector(384)`. `embed_docs.py`'s
  memories pass is therefore cut from this extract, and `memory_pgvector.py`'s
  `embed_memory` / `semantic_search_memories` do not travel.
- **No read service.** The upstream endpoints (`/api/rage/embed`,
  `/api/rage/embed/stats`, `POST /chat/docs`) live inside a 17,554-line FastAPI
  monolith that is deliberately not copied. `design-ingest.md` §7 records where
  they are so they can be reproduced in ~150 lines.
- **`corpus/docs-access.json` is a frozen snapshot.** Regenerate it with
  `node rage/corpus/docs-map.mjs` (it has a `--check` mode intended as a CI
  staleness gate) or the tier map drifts from the corpus.
- **`~/ragenet` is not a dependency.** Grepping every `.py` upstream for
  `ragenet` returns zero hits. It is a sibling federation layer under its own
  Apache-2.0, not part of this stack.

---

## 9. What is not in this directory, on purpose

No credentials of any kind: no DSN, no password, no role, no API token, no
`.env`, no `.env.new`, no vault code, no vault key name. The production
PostgreSQL password that appears in the upstream source does not appear here,
including in comments, docstrings and example commands. Every connection is by
`$RAGE_DB_DSN` at run time, and the fallback deliberately has no user and no
password so that a misconfigured box fails loudly instead of connecting with a
shipped secret.

If you are re-deriving this directory from upstream: **copy files by explicit
path, never by directory.** `mindX:.env.new` is git-tracked and carries live
provider keys; a `cp -r` puts them in a public repo.
