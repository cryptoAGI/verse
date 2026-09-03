# SPDX-License-Identifier: Apache-2.0
"""Regression tests for the doc_embeddings tail-orphan bug.

``embed_and_store_doc`` upserts on ``(doc_name, chunk_idx)``, so it can only
overwrite the indices the current run produces. When a document re-chunks to
FEWER pieces the rows above the new count survive holding the PREVIOUS text —
and ``semantic_search_docs`` still returns them, so stale content is served as
current. Observed 2026-08-28: 6 such rows across 4 DeltaVerse docs.

The fix prunes ``chunk_idx >= len(chunks)`` after a successful store. It must NOT
prune on a run that stored nothing, since a dead embedding backend is no evidence
about the document's true shape.

DB-dependent, so gated behind a Postgres reachability probe and skipped rather
than failed when pg is unavailable (same idiom as test_catalogue_projector).
"""
from __future__ import annotations

import asyncio

import pytest


def _pg_up() -> bool:
    """Throwaway connection so we don't bind the shared module pool to an
    ephemeral event loop."""
    async def _probe():
        import asyncpg
        from store.memory_pgvector import DB_DSN
        conn = await asyncpg.connect(DB_DSN, timeout=4)
        await conn.close()
        return True
    try:
        return bool(asyncio.run(_probe()))
    except Exception:
        return False


pg_required = pytest.mark.skipif(not _pg_up(), reason="Postgres/pgvector not reachable")

DOC = "TESTPROBE/orphan-prune-regression"
CHUNK = 20                                        # small window keeps embeds fast
LONG = " ".join(f"alpha{i}" for i in range(80))   # -> 4 chunks
SHORT = " ".join(f"beta{i}" for i in range(20))   # -> 1 chunk


async def _rows(pool):
    r = await pool.fetch(
        "SELECT chunk_idx, text_content FROM doc_embeddings WHERE doc_name=$1 "
        "ORDER BY chunk_idx", DOC)
    return [(x["chunk_idx"], x["text_content"]) for x in r]


@pg_required
def test_reingest_prunes_tail_orphans_and_spares_failed_runs():
    async def _run():
        import store.memory_pgvector as pg
        from store.memory_pgvector import get_pool, embed_and_store_doc

        pool = await get_pool()
        assert pool is not None, "no pgvector pool"
        await pool.execute("DELETE FROM doc_embeddings WHERE doc_name=$1", DOC)
        try:
            # a long document lands as several chunks
            n_long = await embed_and_store_doc(DOC, LONG, chunk_size=CHUNK, interactive=True)
            assert n_long > 1, f"expected a multi-chunk doc, got {n_long}"
            assert len(await _rows(pool)) == n_long

            # re-ingesting the SAME doc_name with shorter text must leave the
            # store matching the document as it is NOW — no stale tail.
            n_short = await embed_and_store_doc(DOC, SHORT, chunk_size=CHUNK, interactive=True)
            rows = await _rows(pool)
            assert n_short == 1, f"expected 1 chunk, got {n_short}"
            assert len(rows) == n_short, f"tail orphans survived: {[i for i, _ in rows]}"
            assert rows[0][1].startswith("beta"), "row 0 still holds the previous text"

            # growing again must not lose anything
            n_grow = await embed_and_store_doc(DOC, LONG, chunk_size=CHUNK, interactive=True)
            rows_grown = await _rows(pool)
            assert len(rows_grown) == n_grow == n_long

            # a run where every embed fails must not delete the good rows
            real = pg.generate_embedding

            async def _dead(*a, **k):
                return None

            pg.generate_embedding = _dead
            try:
                n_fail = await embed_and_store_doc(DOC, SHORT, chunk_size=CHUNK,
                                                   interactive=True)
            finally:
                pg.generate_embedding = real
            assert n_fail == 0
            assert len(await _rows(pool)) == n_long, \
                "a failed run pruned rows it had no evidence to prune"
        finally:
            await pool.execute("DELETE FROM doc_embeddings WHERE doc_name=$1", DOC)

    asyncio.run(_run())
