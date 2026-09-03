#!/usr/bin/env python3
"""
Batch embed all docs + memories into pgvector using local Ollama.

Embeds:
  - docs/*.md → doc_embeddings table (chunked, 500 words per chunk)
  - memories table → memories.embedding column

Uses nomic-embed-text via Ollama at localhost:11434.

Usage: python scripts/embed_docs.py [--interactive]

--interactive bypasses the ResourceGovernor CPU-throttle (embed calls are
otherwise deferred and return None while the box is busy). Operator-supervised
backfills only — same contract as scripts/ingest_reference_docs --aggressive.
"""

import sys
import asyncio
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from utils.config import PROJECT_ROOT

INTERACTIVE = "--interactive" in sys.argv


async def main():
    from store.memory_pgvector import (
        get_pool, embed_and_store_doc, embed_memory, generate_embedding,
    )

    # Test embedding model
    print(f"Testing embedding model... (interactive={INTERACTIVE})")
    test = await generate_embedding("hello world", interactive=INTERACTIVE)
    if not test:
        print("ERROR: Embedding model unavailable — either the embed model is "
              "missing from Ollama/vLLM or the ResourceGovernor deferred the "
              "call (CPU busy). Retry with --interactive for a supervised backfill.")
        return
    print(f"  Model OK — {len(test)} dimensions")

    pool = await get_pool()
    if not pool:
        print("ERROR: Cannot connect to PostgreSQL")
        return

    # Embed all public docs — RECURSIVE so subfolders (docs/rage/, docs/agents/,
    # …) are embedded too, not just docs/*.md. doc_name is the docs/-relative
    # posix path minus .md (e.g. "rage/EMBEDDING_SYSTEM"), matching the key the
    # UI uses at /doc/{name:path} and the reference ingester's convention.
    # The gated private subtrees (operations/, blockchain/, publications/pdf/)
    # are skipped here — they are owned by scripts/ingest_reference_docs.py so
    # they land with the correct prefix and stay out of public /chat/docs.
    from utils.reference_corpus import is_private_doc as _is_private_doc, _is_excluded

    docs_dir = PROJECT_ROOT / "docs"
    doc_files = []
    for f in sorted(docs_dir.rglob("*.md")):
        rel = f.relative_to(docs_dir)
        if _is_excluded(rel) or _is_private_doc(rel.as_posix()):
            continue
        doc_files.append(f)
    print(f"\nEmbedding {len(doc_files)} documents (recursive, public only)...")

    total_chunks = 0
    for i, f in enumerate(doc_files):
        doc_name = f.relative_to(docs_dir).as_posix()[:-3]  # strip ".md"
        try:
            text = f.read_text(encoding="utf-8", errors="replace")
            stored = await embed_and_store_doc(doc_name, text, interactive=INTERACTIVE)
            total_chunks += stored
            if (i + 1) % 10 == 0 or i == 0:
                print(f"  [{i+1}/{len(doc_files)}] {doc_name}: {stored} chunks")
        except Exception as e:
            print(f"  ERROR {doc_name}: {e}")

    print(f"  Documents: {len(doc_files)} files → {total_chunks} embedded chunks")

    # Embed memories without embeddings
    rows = await pool.fetch(
        "SELECT memory_id, content FROM memories WHERE embedding IS NULL LIMIT 500"
    )
    print(f"\nEmbedding {len(rows)} memories...")

    mem_count = 0
    for i, row in enumerate(rows):
        try:
            import json
            content = row["content"]
            if isinstance(content, str):
                content = json.loads(content)
            # Extract text from content
            text = content.get("summary", "") or content.get("data", {}).get("summary", "") or str(content)[:2000]
            if len(text) > 50:
                ok = await embed_memory(row["memory_id"], text)
                if ok:
                    mem_count += 1
            if (i + 1) % 50 == 0:
                print(f"  [{i+1}/{len(rows)}] {mem_count} embedded")
        except Exception as e:
            if mem_count < 3:
                print(f"  ERROR: {e}")

    print(f"  Memories: {mem_count} embedded")

    # Summary
    summary = await pool.fetchrow(
        """SELECT
            (SELECT COUNT(*) FROM doc_embeddings WHERE embedding IS NOT NULL) as docs,
            (SELECT COUNT(*) FROM memories WHERE embedding IS NOT NULL) as mems,
            (SELECT pg_size_pretty(pg_database_size('mindx'))) as db_size"""
    )
    print(f"\n=== Embedding Complete ===")
    print(f"  Doc embeddings: {summary['docs']}")
    print(f"  Memory embeddings: {summary['mems']}")
    print(f"  Database size: {summary['db_size']}")

    await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
