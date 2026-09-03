-- SPDX-License-Identifier: MIT
-- cryptoAGI/verse — rage/schema/doc_embeddings.sql
--
-- THE STORE, AS ONE FILE.
--
-- This file is NEW in cryptoAGI/verse. It is not a copy of anything, because
-- there is nothing to copy: `find ~/mindX -name '*.sql'` returns only vendored
-- netdata test seeds. The doc_embeddings DDL exists upstream in exactly one
-- place — inline in Python, at
--   mindX:scripts/ingest_deltaverse_docs.py lines 45-53 (the table)
--   mindX:scripts/ingest_deltaverse_docs.py lines 87-107 (extensions + index)
-- Every statement below is TRANSCRIBED from that source or from
--   mindX:agents/memory_pgvector.py       (the upsert, the prune, the query)
--   mindX:scripts/install_pgvectorscale.sh (the CONCURRENTLY index build)
-- with the file:line cited above each block. Nothing here is invented; where a
-- thing does not exist upstream, section 6 says so instead of filling the gap.
--
-- Target: PostgreSQL 16 · pgvector >= 0.8 · pgvectorscale 0.9.0 (optional).
-- Apply:  psql "$RAGE_DB_DSN" -v ON_ERROR_STOP=1 -f rage/schema/doc_embeddings.sql
--
-- Running this file is OPTIONAL. ingest_deltaverse_docs.py executes sections
-- 1-3 itself at every start (ensure_schema), so a first run bootstraps an empty
-- database unaided. This file exists so the store can be read, reviewed and
-- stood up without reading Python.


-- ═══════════════════════════════════════════════════════════════════════════
-- 1. EXTENSIONS  — the graceful-degradation fork lives here
-- ═══════════════════════════════════════════════════════════════════════════
-- Transcribed from ingest_deltaverse_docs.py:89-95 (async ensure_schema):
--
--     await c.execute("CREATE EXTENSION IF NOT EXISTS vector;")
--     try:
--         await c.execute("CREATE EXTENSION IF NOT EXISTS vectorscale;")
--         diag["backend"] = "pgvectorscale"
--     except Exception as e:
--         diag["backend"] = "pgvector"
--         diag["vectorscale"] = f"unavailable ({type(e).__name__}) — run scripts/install_pgvectorscale.sh for DiskANN"
--
-- vector is REQUIRED. vectorscale is OPTIONAL and its absence is not an error:
-- in psql, `\set ON_ERROR_STOP 1` would abort on it, so it is deliberately
-- issued with ON_ERROR_STOP off for that one statement.

CREATE EXTENSION IF NOT EXISTS vector;

\set ON_ERROR_STOP 0
-- If pgvectorscale is not installed on this box, PostgreSQL answers
--   ERROR:  extension "vectorscale" is not available   (SQLSTATE 0A000,
--   surfaced to asyncpg as FeatureNotSupportedError — the exact class name
--   recorded in the last production run, see section 5).
-- That is the DEGRADED path, not a failure. Continue.
CREATE EXTENSION IF NOT EXISTS vectorscale;
\set ON_ERROR_STOP 1


-- ═══════════════════════════════════════════════════════════════════════════
-- 2. THE TABLE  — quoted verbatim
-- ═══════════════════════════════════════════════════════════════════════════
-- mindX:scripts/ingest_deltaverse_docs.py:45-53, the `DDL`
-- string constant, character for character:
--
--     DDL = """
--     CREATE TABLE IF NOT EXISTS doc_embeddings (
--         doc_name     TEXT NOT NULL,
--         chunk_idx    INTEGER NOT NULL,
--         text_content TEXT NOT NULL,
--         embedding    vector(1024),
--         PRIMARY KEY (doc_name, chunk_idx)
--     );
--     """
--
-- Three properties of this table are load-bearing and must not be "improved":
--
--   · vector(1024) is a HARD CONSTRAINT, not a default. memory_pgvector.py:666
--     declares `SCHEMA_EMBED_DIMS = 1024  # width baked into
--     doc_embeddings.embedding / memories.embedding`, and :765-770 warns at
--     import time if the active model's dims differ. Changing the width means
--     ALTER + a FULL re-embed. Two registry models are 1024-dim and therefore
--     drop-in (bge-m3, mxbai-embed-large); nomic-embed-text (768) and
--     all-minilm (384) are NOT, and are documented-not-hidden for that reason.
--
--   · PRIMARY KEY (doc_name, chunk_idx) IS the upsert key. It is the conflict
--     target of the only INSERT in the pipeline (section 4.1). Drop it or make
--     it a surrogate id and every re-ingest becomes an append.
--
--   · embedding is NULLABLE. Every read path filters `WHERE embedding IS NOT
--     NULL` (memory_pgvector.py:1166, :1330, :1350) precisely because a row can
--     exist without a vector.

CREATE TABLE IF NOT EXISTS doc_embeddings (
    doc_name     TEXT NOT NULL,
    chunk_idx    INTEGER NOT NULL,
    text_content TEXT NOT NULL,
    embedding    vector(1024),
    PRIMARY KEY (doc_name, chunk_idx)
);


-- ═══════════════════════════════════════════════════════════════════════════
-- 3. THE INDEX  — DiskANN when vectorscale is present, HNSW when it is not
-- ═══════════════════════════════════════════════════════════════════════════
-- Transcribed from ingest_deltaverse_docs.py:97-107:
--
--     if diag["backend"] == "pgvectorscale":
--         await c.execute("CREATE INDEX IF NOT EXISTS doc_embeddings_diskann "
--                         "ON doc_embeddings USING diskann (embedding vector_cosine_ops);")
--         diag["index"] = "diskann (StreamingDiskANN)"
--     else:
--         await c.execute("CREATE INDEX IF NOT EXISTS doc_embeddings_hnsw "
--                         "ON doc_embeddings USING hnsw (embedding vector_cosine_ops);")
--         diag["index"] = "hnsw (pgvector)"
--
-- Both are vector_cosine_ops because every query in the pipeline uses the `<=>`
-- cosine-distance operator (memory_pgvector.py:1163, :1168). An index built
-- with a different opclass is silently not used by these queries.
--
-- In SQL the branch has to be written by hand. Run 3a OR 3b, not both. The
-- one-liner that decides:
--     SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname='vectorscale')
--                 THEN 'diskann' ELSE 'hnsw' END AS index_to_build;

-- ── 3a. PREFERRED: vectorscale present ────────────────────────────────────
CREATE INDEX IF NOT EXISTS doc_embeddings_diskann
    ON doc_embeddings USING diskann (embedding vector_cosine_ops);

-- ── 3b. FALLBACK: vectorscale absent ──────────────────────────────────────
-- CREATE INDEX IF NOT EXISTS doc_embeddings_hnsw
--     ON doc_embeddings USING hnsw (embedding vector_cosine_ops);

-- ── 3c. The same index on a LIVE table, without a write lock ──────────────
-- install_pgvectorscale.sh:143, verbatim (two -c arguments, because CREATE
-- INDEX CONCURRENTLY cannot run inside a transaction block and therefore
-- cannot share a statement with the SET):
--
--     sudo -u postgres psql -d "$DB" -X \
--       -c "SET maintenance_work_mem='1GB'" \
--       -c "CREATE INDEX CONCURRENTLY IF NOT EXISTS ${t}_diskann ON $t USING diskann (embedding vector_cosine_ops)"
--
-- and the check immediately after (install_pgvectorscale.sh:144) — a failed
-- CONCURRENTLY build leaves an INVALID index behind that must be dropped:
--
--     SELECT indisvalid FROM pg_index
--      WHERE indexrelid::regclass::text = 'doc_embeddings_diskann';
--     -- 't' = good. 'f' = DROP INDEX doc_embeddings_diskann; and re-run.


-- ═══════════════════════════════════════════════════════════════════════════
-- 4. THE STATEMENTS THE PIPELINE ACTUALLY RUNS  (reference, not DDL)
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 4.1 The upsert. memory_pgvector.py:1063-1067, verbatim ────────────────
-- This is THE write. There is no other INSERT into doc_embeddings anywhere.
--
--     INSERT INTO doc_embeddings (doc_name, chunk_idx, text_content, embedding)
--     VALUES ($1, $2, $3, $4::vector)
--     ON CONFLICT (doc_name, chunk_idx) DO UPDATE SET text_content=$3, embedding=$4::vector
--
-- ON CONFLICT (doc_name, chunk_idx) — the table's primary key — is what makes
-- every ingestor re-runnable. $4 is passed as `str(emb)`, i.e. Python's list
-- repr '[0.1, 0.2, …]', cast server-side by ::vector. That is why the pipeline
-- needs no pgvector client codec on the asyncpg connection.

-- ── 4.2 The tail-orphan prune. memory_pgvector.py:1092-1099, verbatim ─────
-- Runs only when stored > 0. The upsert can only overwrite the indices THIS
-- run produced, so a document that re-chunks SMALLER leaves live rows above
-- the new count still holding the previous text — and semantic_search_docs
-- still returns them as current. Observed 2026-08-28: 6 such rows across 4
-- DeltaVerse docs. Guarded on stored > 0 because a run that wrote nothing is
-- no evidence about the document's shape (the embed backend may just be down).
--
--     WITH gone AS (
--         DELETE FROM doc_embeddings
--         WHERE doc_name = $1 AND chunk_idx >= $2
--         RETURNING 1
--     ) SELECT count(*) FROM gone
--
-- This is the single behaviour with a regression test upstream:
-- mindX:tests/test_doc_embeddings_orphan_prune.py (100 lines).

-- ── 4.3 The read. memory_pgvector.py:1163-1170, verbatim ──────────────────
-- exclude_sql is built from exclude_doc_prefixes as repeated
-- " AND doc_name NOT ILIKE $n" with %/_/\ escaped — the gate must run IN SQL,
-- or private chunks displace public ones inside top_k before any filter sees
-- them.
--
--     SELECT doc_name, chunk_idx, text_content,
--            1 - (embedding <=> $1::vector) as similarity
--       FROM doc_embeddings
--      WHERE embedding IS NOT NULL{exclude_sql}
--   ORDER BY embedding <=> $1::vector
--      LIMIT $2

-- ── 4.4 The diagnostics query. ingest_deltaverse_docs.py:125-127, verbatim ─
-- What `--check` prints. split_part(doc_name,'/',2) is the OVERLORD tier,
-- because doc_name is deltaverse/<tier>/<relpath>.
--
--     SELECT split_part(doc_name,'/',2) AS grp,
--            count(DISTINCT doc_name) docs,
--            count(*) chunks
--       FROM doc_embeddings
--      WHERE doc_name LIKE 'deltaverse/%'
--   GROUP BY 1 ORDER BY 1

-- ── 4.5 The resume query. ingest_deltaverse_docs.py:142-143, verbatim ─────
--     SELECT DISTINCT doc_name FROM doc_embeddings WHERE doc_name LIKE 'deltaverse/%'


-- ═══════════════════════════════════════════════════════════════════════════
-- 5. VERIFY  — prove which index the planner actually chose
-- ═══════════════════════════════════════════════════════════════════════════
-- The contract is not "an index exists", it is "the scan uses it". This is the
-- shape install_pgvectorscale.sh:157 runs at the end of every install:
--
--     EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON)
--     SELECT 1 FROM doc_embeddings ORDER BY embedding <=> '<a real vector>'::vector LIMIT 5;
--
-- and greps the plan for 'Index Scan|Seq Scan|Execution Time'. "Seq Scan" here
-- means the ANN index is not being used — which is exactly the state the prod
-- store was found in on 2026-08-26 (install_pgvectorscale.sh:19-21: "the prod
-- store ran with NO ANN index at all: every RAGE query was a sequential scan
-- over 5.3 GB").

-- What is installed:
SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','vectorscale');

-- What indexes exist and whether they are valid:
SELECT indexrelid::regclass AS index,
       indisvalid           AS valid,
       pg_size_pretty(pg_relation_size(indexrelid)) AS size
  FROM pg_index
 WHERE indrelid = 'doc_embeddings'::regclass;

-- How much is actually embedded:
SELECT count(*) AS rows,
       count(embedding) AS embedded,
       count(DISTINCT doc_name) AS docs
  FROM doc_embeddings;

-- Self-verifying EXPLAIN — takes a vector already in the table, so it needs no
-- embedding backend to run:
--   EXPLAIN (ANALYZE, TIMING OFF, SUMMARY ON)
--   SELECT 1 FROM doc_embeddings
--    ORDER BY embedding <=> (SELECT embedding FROM doc_embeddings WHERE embedding IS NOT NULL LIMIT 1)
--    LIMIT 5;


-- ═══════════════════════════════════════════════════════════════════════════
-- 6. WHAT THIS FILE DELIBERATELY DOES NOT CONTAIN
-- ═══════════════════════════════════════════════════════════════════════════
--
-- NO CREDENTIALS. No DSN, no role, no password, no CREATE ROLE, no GRANT. The
-- string the password literal appears nowhere in cryptoAGI/verse. Connection is
-- entirely by $RAGE_DB_DSN at run time.
--
-- NO `memories` TABLE. It is referenced by code that ships in the extract —
-- embed_memory() at memory_pgvector.py:1143 does
-- `UPDATE memories SET embedding = $1::vector WHERE memory_id = $2`, and
-- count_embeddings()/health_check() read it — but ITS DDL DOES NOT EXIST
-- UPSTREAM. The only CREATE TABLE memories in ~/mindX is
-- scripts/legacy/install_pgvector_bootstrap.sh:153, and it is not the same
-- table: it targets a DIFFERENT database (mindx_memory, not mindx), it has NO
-- embedding column at all (vectors live in a separate memory_embeddings table
-- at vector(384) — the obsolete all-MiniLM width), and it has no `tier` column,
-- which scripts/migrate_to_pgvector.py:46-48 inserts into. That script's four
-- target tables (memories, beliefs, godel_choices, agents) have no authored
-- schema anywhere in the repo.
--
-- CONSEQUENCE, stated plainly rather than papered over: everything in this file
-- runs on a clean box. The `memories` half of embed_docs.py and the whole of
-- migrate_to_pgvector.py DO NOT — they will fail with
-- `relation "memories" does not exist`. That is why the verse extract cuts the
-- memories pass from embed_docs.py and ships migrate_to_pgvector.py only as a
-- documented conversion PATTERN. See design-ingest.md §3.
--
-- NO TUNING. No diskann storage_layout / num_neighbors, no hnsw m/ef_construction,
-- no ivfflat lists. Upstream sets none of them; inventing values here would be
-- fabrication, and the defaults are what the measured production store runs.
--
-- ═══════════════════════════════════════════════════════════════════════════
-- 7. THE LAST RECORDED PRODUCTION RUN  (evidence, not a target)
-- ═══════════════════════════════════════════════════════════════════════════
-- DeltaVerse:live/rage-ingest.json, read directly:
--   dims 1024 · interactive true · files 221 · chunks 72 · seconds 16447.4
--   backend "pgvector" · index "hnsw (pgvector)"
--   vectorscale "unavailable (FeatureNotSupportedError) — run scripts/install_pgvectorscale.sh for DiskANN"
--   ok false · failures[] = 149 entries, nearly all {"why": "0 chunks embedded"}
--
-- Read it honestly. That run took 4h34m to store 72 chunks and 149 of 221
-- surfaces embedded nothing. It is the DEGRADED path working exactly as
-- designed — the store came up on HNSW instead of refusing to start — over an
-- embedding backend that was mostly timing out. It ships as the diagnostics
-- SCHEMA example, never as a picture of a healthy store.
