# PROVENANCE

Every tree in this repository, mapped to the upstream git repository it came
from and the commit it was taken at — plus, where live and repo disagree, a
statement of which side this mirror took and why.

The rule followed throughout: **if it is in a git repository whose address we
know, cite the address.** Bytes are not presented as originless when their
origin is on record.

---

## 1. The four checkouts, pinned

Verified with `git rev-parse HEAD` on 2026-09-02.

| checkout | upstream address | pinned commit | branch | working tree |
|---|---|---|---|---|
| `~/DeltaVerse` | `https://github.com/AgenticPlace/DeltaVerse.git` | `aad4cb5fa23e4dc068a36b827bb8d39bab9af727` | `ollywoo/voicey-audiocpp` | **218 files dirty** |
| `~/mindX` | `https://github.com/AgenticPlace/mindX.git` | `bf3e6899cf0a969c5ecf678f9bc4ea581e57dcf7` | `mindx/live-substrate-and-retention` | **222 files dirty** |
| `~/ragenet` | `https://github.com/GATERAGE/RAGEnet.git` | `91091c37932ec8b26960cea082f30187a19246db` | `main` | clean |
| `~/gitmind` | `https://github.com/Professor-Codephreak/gitmind.git` | `c4b379ce0fe688a588e22e92ba20a1ad65d59f0c` | `master` | clean |

`aad4cb5` is *voices: LISTEN is the trigger, autostart off* (2026-09-02
21:17:43 −0700). `bf3e689` is *docsreader gets a page of its own that reads
itself, once* (2026-09-02 21:54:36 −0700). `91091c3` is *RAGEnet — the
retrieval network* (2026-08-29). `c4b379c` is *gitmind 0.1.0* (2026-06-23).

### The pins are not yet fully honest, and that is stated here rather than hidden

Two of the four checkouts have dirty working trees, and some of the files this
repository ships are among the dirty ones. A SHA that does not contain the
shipped bytes is worse than no SHA, because it invites a reader to `git
checkout` and diff, and get a false negative.

Specifically, at the time of writing:

- `~/DeltaVerse/engine/ngn/doc-audio.js` and `doc-reader.js` are **modified,
  uncommitted**.
- `~/DeltaVerse/engine/ngn/chainmarketcap-substrate.js` and its `.xml` sidecar
  are **untracked**.
- `~/mindX/agents/memory_pgvector.py`, `~/mindX/scripts/embed_docs.py` and
  `~/mindX/scripts/install_pgvectorscale.sh` are **modified, uncommitted** —
  three of the six ingestors. Their last commits are old:
  `embed_docs.py` at `1e8464ae2` (2026-04-02), `migrate_to_pgvector.py` at
  `5dc2332f0` (2026-04-02), `memory_pgvector.py` at `79f2bdd6d` (2026-08-28),
  `ingest_deltaverse_docs.py` at `4a39673b1` (2026-07-11).

**Required before this file is truthful: commit upstream, then re-pin.** Until
then, treat the SHAs above as the nearest published ancestor, not as a
reproduction recipe.

### One address caveat

`~/mindX` has eight configured remotes and its current branch tracks
`abaracadabra/mindX.git`. The address cited throughout this file is `origin`,
`https://github.com/AgenticPlace/mindX.git`, per the provenance rule. The same
holds for `~/DeltaVerse`, whose `origin` is
`https://github.com/AgenticPlace/DeltaVerse.git`.

---

## 2. `www/` — the mirrored docroot

Source of record: `/home/deltaverse/www` on the host serving
deltaverse.pythai.net. 24,236 regular files, 730,838,902 bytes, 2,326
directories.

The single most important finding: **the repository is not the source for the
pages.** Ten of the twelve live root HTML files do not exist in
`~/DeltaVerse` at all, and the app's logic lives in inline `<script>`, not in
linked files. For those pages the live docroot is the only source.

### 2.1 Root pages and site files

| path | upstream | pinned at | authority |
|---|---|---|---|
| `www/index.html`, `404.html`, `map.html`, `periphery.html`, `voices.html`, `robots.txt`, `sitemap.xml`, `deltaverse-repos.txt` | `AgenticPlace/DeltaVerse.git` — `deploy/web2/deltaverse-landing/` | `aad4cb5` | **repo**, with the cache-bust stamper re-run |
| `www/ollywoo.html`, `www/llms.txt` | `AgenticPlace/DeltaVerse.git` — repo **root** | `aad4cb5` | **repo** — byte-identical |
| `www/docsreader.html`, `docsplayer.html`, `codephreak.html`, `look.html` | `AgenticPlace/mindX.git` — `mindx_backend_service/deltaverse/` | `bf3e689` | **mindX** — byte-identical live; **absent from `~/DeltaVerse` entirely** |
| `www/allchain.html`, `www/chainmarketcap.html` | live docroot only | — | **live** |

**Drift, stated precisely.** The source for the landing pages is
`~/DeltaVerse/deploy/web2/deltaverse-landing/`, *not* the repository root —
root `index.html` is a different 203-line application; the live one is 1,145
lines. Against the correct tree, `index.html`, `robots.txt`, `sitemap.xml` and
`deltaverse-repos.txt` are **byte-identical** live vs repo. The other four
differ, and **100 % of the difference is deploy-time cache-bust stamping**:
the repo carries `?v=ASSETV` (404: 6 lines, map: 8 lines) or a bare `src` with
no query at all (periphery: 20 lines), and the deploy step substitutes
`?v=d775f1f2`. `voices.html` carries a stale `?v=e669d523` in repo against
`?v=d775f1f2` live (6 lines). **Zero semantic drift.**

*Side taken:* the repo, with the stamper re-run — except for `allchain.html`
and `chainmarketcap.html`, where live is the only source. The
192,265-byte `chainmarketcap.html` alone carries 2,592 lines of inline
application logic that exists nowhere in git.

### 2.2 `www/engine/` — 32 files

Upstream `AgenticPlace/DeltaVerse.git` (`engine/`), pinned `aad4cb5`, **except
as noted**. 29 of 32 files are byte-identical live vs repo.

| file | authority | why |
|---|---|---|
| `engine/frequency-source.js` + `.xml` | **repo** `aad4cb5` | identical |
| `engine/ngn/*.js` (13 of 15) + `.xml` sidecars | **repo** `aad4cb5` | identical |
| `engine/ngn/doc-reader.js` | **mindX** `bf3e689` | **real semantic drift, 623 changed lines.** Live is 63,766 bytes; `~/DeltaVerse` has 39,041. Live is byte-identical to the mindX copy (md5 `856f116424`). DeltaVerse's copy is ~5 hours stale. |
| `engine/ngn/wordpress-reader.js` | **mindX** `bf3e689` | live == mindX byte-for-byte; absent from `~/DeltaVerse` |
| `engine/ngn/audio_rack.js` | **live only** | 229,832 bytes. `find ~/DeltaVerse -name 'audio_rack*'` returns nothing and `git log -- '*audio_rack*'` is empty in both repos. **No commit anywhere.** The largest orphan in the tree. |
| `engine/ngn/doc-audio.js`, `engine/ngn/voices.js` | **repo** `aad4cb5` | live == DeltaVerse; the mindX copies are the stale ones |

`audio_rack.js` is also the one mixed-licence file on the site: a first-party
mindX "dreamknob rack" React island, esbuild-bundled with React 18.3.1,
react-dom, scheduler, react-jsx-runtime and dreamknob 1.1.4. Its trailing
`Bundled license information:` block reproduces only the four React licences.
Dreamknob's MIT (© 2026 Dreamodus Software Inc., confirmed from
`vendor/dreamknob-1.1.4.tgz package/LICENSE` in `~/mindX`) is **not** in the
served bytes. `NOTICE` supplies it.

### 2.3 `www/nGn/`, `www/ollywoo/`, `www/pages/`, `www/gfx/`

Upstream `AgenticPlace/DeltaVerse.git`, pinned `aad4cb5`. Essentially zero
drift:

- `nGn/` — 6/6 byte-identical (`binary-clock/`, `ultimate-input/`).
- `ollywoo/` — 11/11 byte-identical, including `facecap.glb`.
- `pages/` — 1/1 (`periphery.css`, the only `.css` on the entire site).
- `gfx/` — 24/25 byte-identical. `gfx/og-deltaverse.jpg` is absent from
  `~/DeltaVerse/gfx/` but present at
  `deploy/web2/deltaverse-landing/og-deltaverse.jpg` (97,271 bytes) — a
  landing asset copied to a different path at deploy time, not a missing file.

*Side taken:* the repo throughout.

**Honest gap:** `nGn/cycle.html` is **not deployed**. The live `nGn/` contains
only `binary-clock/` and `ultimate-input/`. `cycle.html` exists in the repo
(`~/DeltaVerse/nGn/cycle.html`, `~/DeltaVerse/twengine/cycle.html`) but was
never served here, so there is nothing to diff and no drift to report.

**Licence note on `nGn/binary-clock/`:** `binary-clock.js` line 10 reads
`// License: BANKON`, and `README.md` repeats it. There is no BANKON licence
text anywhere in any of these repositories — grepping finds only references
*to* the name. `IMPORT.md` records that this is vendored upstream code, not a
rewrite: the only change from
`https://github.com/Professor-Codephreak/BinaryClock.git` is the removal of a
Google Fonts CDN injection. The copyright holder is the same person as this
project's author, so it is his to restate — and `.reuse/dep5` records that
restatement as an explicit decision (Apache-2.0 OR GPL-3.0-or-later), not as
an assumption.

**`nGn/ultimate-input/`** is the contrasting good case: a clean-room custom
element rewritten from
`https://github.com/Professor-Codephreak/ultimate-input-field.git` (MIT). The
header names the upstream and enumerates every deviation — React removed, four
docks became nine, no CDN — and `IMPORT.md` records the derivation. First-party
expression with documented MIT ancestry, carried into `NOTICE`.

### 2.4 `www/vendor/` — 31M, upstream code

| tree | upstream address | pinned at | licence |
|---|---|---|---|
| `www/vendor/three/` | `https://github.com/mrdoob/three.js.git` (r184) | `aad4cb5` via `~/DeltaVerse/vendor/` | MIT — `www/vendor/three/LICENSE` ships |
| `www/vendor/mediapipe/` | `https://github.com/google-ai-edge/mediapipe.git` | `aad4cb5` via `~/DeltaVerse/vendor/` | Apache-2.0 — **licence text absent, must be added** |

All 437 vendor files are **byte-identical** live vs `~/DeltaVerse/vendor/`,
and `git ls-files vendor` returns 437 against 437 on disk: fully tracked,
nothing modified, nothing untracked. Pin `aad4cb5` reproduces this tree
exactly.

**Version skew inside three.js, recorded because it is real:**
`three.core.min.js` and `three.module.min.js` carry `Copyright 2010-2026` and
`const t="184"`. `three.webgpu.min.js` and `three.tsl.min.js` carry
`Copyright 2010-2025`, and `vendor/three/MANIFEST.json` calls that tier
*"r0.182 (standalone bundle; carries its own core)"*. **Two different three.js
revisions ship side by side.** Both MIT; only the provenance record was
imprecise, and this line corrects it.

**Foreign copyrights inside `vendor/three/addons/`, not covered by
`vendor/three/LICENSE`:**

| file | upstream | licence |
|---|---|---|
| `addons/libs/lil-gui.module.min.js` | `https://github.com/georgealways/lil-gui.git` | MIT, © George Michael Brower, v0.17.0 |
| `addons/libs/potpack.module.js` | `https://github.com/mapbox/potpack.git` | ISC, © Vladimir Agafonkin / Mapbox |
| `addons/loaders/EXRLoader.js` | `https://github.com/syoyo/tinyexr.git` + OpenEXR | BSD-3-Clause ×2, reproduced in full inline — the correct pattern |
| `addons/fonts/gentilis_*.typeface.json` | SIL International | **OFL-1.1** — clause 5 forbids distribution under any other licence |
| `addons/fonts/helvetiker_*`, `optimer_*.typeface.json` | MAGENTA Ltd, 2004 | **MgOpen** — field-of-use restriction GPL-3.0 §7 forbids adding |

**`www/vendor/mediapipe/` is the licensing gap that gates a public push.**
`vision_bundle.mjs` (139,710 bytes) has had its header stripped — grepping it
for `copyright`, `apache`, `licen[cs]e` or a version string returns zero
matches. `wasm/vision_wasm_internal.js` (203,819 B) and
`wasm/vision_wasm_nosimd_internal.js` (203,672 B) are bare Emscripten output.
`wasm/vision_wasm_internal.wasm` is 9,514,390 bytes and
`wasm/vision_wasm_nosimd_internal.wasm` is 9,379,090 — the only two `.wasm`
files in the docroot, downloaded and executed by every visitor to
`ollywoo.html` through `ollywoo/faicey.js`. `strings` on the binary confirms
statically-linked MediaPipe + TFLite + XNNPACK, all Apache-2.0. The directory
holds no LICENSE and no README, and `~/DeltaVerse/vendor/README.md` documents
only ethers, algosdk, solana-web3 and arweave — MediaPipe is not in that table
at all. **Apache-2.0 §4 requires the licence and NOTICE to travel with the
binary. Add both before this repository is public.**

**Two classification traps inside `www/vendor/`.**
`vendor/three/machine.mjs` opens `/*! DeltaVerse three.js machine — modular
tier loader` and `vendor/three/MANIFEST.json` is first-party, as are the 49
`vendor/**/index.html` DV-FOLDER-GUARD stubs (1,932 bytes each, generated by
`scripts/guard-folders.mjs`). These are `AgenticPlace/DeltaVerse.git` at
`aad4cb5`, dual-licensed, **not** three.js MIT. They also each carry
`<meta name="copyright" content="© 2026 DeltaVerse — OVERLORD. All rights
reserved.">` inside third-party MIT trees, which reads as a proprietary claim
over three.js and MediaPipe. `.reuse/dep5` draws the line explicitly; the meta
tag should be softened in the generator.

**`www/vendor/mediapipe/face_landmarker.task`** (3,758,596 bytes of trained
model weights) — **terms not established.** Google licenses MediaPipe model
bundles separately from library source, and no model card, licence or version
accompanies the file. Recorded as unresolved; do not assume Apache-2.0.

### 2.5 `www/coinlogos/` — addressing layer only (41M); the 697M / 23,593 images are NOT shipped

**Not in any known git repository.** Searched `~/DeltaVerse` and `~/mindX`; no
`coinlogos` directory in either. The live docroot is the only copy, so **live
is authoritative and there is no SHA to pin.**

The builder is on record: `~/DeltaVerse/scripts/coinlogos-index.py`, pinned
`aad4cb5`. That script is DeltaVerse-licensed; its *output* is not.

Upstream sources, per `www/coinlogos/SOURCES.md` (harvest date 2026-08-15):

| upstream address | licence | files |
|---|---|---|
| `https://github.com/trustwallet/assets` | MIT | 12,189 |
| `https://github.com/0xa3k5/web3icons` | CC0-1.0 | 3,612 |
| `https://github.com/cosmos/chain-registry` | "open" — **no SPDX identifier** | 2,052 |
| `https://github.com/MetaMask/contract-metadata` | "open" — **no SPDX identifier** | 1,634 |
| `https://github.com/spothq/cryptocurrency-icons` | CC0 | 404 |
| `https://github.com/ethereum-lists/chains` | "open" — **no SPDX identifier** | URLs only |

**Two obligations travel and are reproduced verbatim in `NOTICE`:**

> *"every one of these repos is openly licensed, but the individual logos
> remain the trademarks of the projects they represent. An open repo license is
> permission to redistribute the file, not permission to imply endorsement."*

and **"Data provided by CoinGecko"**, required for the 27,977 cross-mapped
records. CoinGecko and CoinMarketCap imagery was deliberately **not** mirrored
— ToS — and appears in the manifest tagged `"rehostable": false`;
`resolve.py`'s `rehostable_only=True` filters it for any caller intending to
cache or redistribute.

**Two defects recorded, not fixed by omission.** (a) Three sources are labelled
only "open" — an unnamed licence is not a verified one. (b) `SOURCES.md`
disagrees with its own sibling `report.md`, which lists two further sources
`SOURCES.md` omits: `bgd-labs-web3-icons` (MIT) and `polkadot-js-apps`
(Apache-2.0). Both files ship verbatim so the disagreement is visible rather
than silently resolved in one direction.

**None of the upstream LICENSE texts are vendored alongside the images.** MIT
and Apache-2.0 both require the notice to travel. `www/coinlogos/LICENSE` and
`NOTICE` supply them.

### 2.6 `www/audio/` — 27M of generated output

**No `audio/` directory exists in `~/DeltaVerse` or `~/mindX`.** Live is the
only copy; there is no SHA for the bytes.

The **generator** is pinned: `www/audio/README.txt` names it explicitly —
*"scripts/render-listen.mjs on the DeltaVerse repo, rendering with espeak-ng
and encoding with opusenc (24 kbps mono)"* — and
`~/DeltaVerse/scripts/render-listen.mjs` (12,504 bytes) is tracked at
DeltaVerse commit `d0215e7`, *the tools map, the audio store, and a 404 that
paints* (2026-09-02 13:17:54).

40 `.opus` parts across five documents (`404`, `map`, `paste`, `periphery`,
`voices`) × five voices (`neural`, `participant`, `overlord`, `ovie`,
`jaimla`), plus 25 part-manifests. Consumed by `engine/ngn/doc-audio.js`.
`README.txt` states the retention policy — 2 GB cap, parts immutable and
content-addressed, *"nothing here is user data"* — and ships verbatim.

*Side taken:* live, as regenerable generated output. The generator ships with
it so it can be reproduced rather than trusted.

### 2.7 `www/docsreader-src/` and `www/assets/` — two honest gaps

- **`www/docsreader-src/` contains exactly one file:** `README.md`, 5,234
  bytes. **No source.** The directory name promises the docsreader sources;
  they are not there. The family it documents lives in
  `AgenticPlace/mindX.git` at `mindx_backend_service/deltaverse/`, so mindX is
  the de facto upstream, but the served directory itself has no git
  provenance.
- **`www/assets/` is completely empty** — zero files, zero subdirectories.
  It does not appear in this repository, because git does not track empty
  directories and inventing content to fill it would be a fabrication.
  `~/DeltaVerse` has no top-level `assets/` either.

---

## 3. `rage/` — the ingest stack

Upstream `https://github.com/AgenticPlace/mindX.git`, pinned `bf3e689`. All
source files verified present at the stated line counts.

| repo path | upstream path | lines | note |
|---|---|---|---|
| `rage/ingest/ingest_deltaverse_docs.py` | `scripts/ingest_deltaverse_docs.py` | 181 | the cleanest extract; carries the only copy of the `doc_embeddings` DDL (lines 45–53) and the DiskANN→HNSW fallback (lines 87–107) |
| `rage/ingest/ingest_reference_docs.py` | `scripts/ingest_reference_docs.py` | 269 | THOT power-of-two chunk ladder + sha256 checkpoint manifest |
| `rage/ingest/embed_docs.py` | `scripts/embed_docs.py` | 124 | batch backfill |
| `rage/ingest/migrate_to_pgvector.py` | `scripts/migrate_to_pgvector.py` | 159 | conversion pattern — **not runnable as shipped**, see below |
| `rage/store/memory_pgvector.py` | `agents/memory_pgvector.py` | 1912 → ~560 | **extract**, not a copy |
| `rage/store/util/logging_config.py` | `utils/logging_config.py` | 104 | must travel: `get_logger` is the only hard module-level import of `memory_pgvector` |
| `rage/store/util/reference_corpus.py` | `utils/reference_corpus.py` | 86 | stdlib-only by design; the gating rules ingest and retrieval both consult |
| `rage/install/install_pgvectorscale.sh` | `scripts/install_pgvectorscale.sh` | 163 | self-contained bash |
| `rage/tests/test_doc_embeddings_orphan_prune.py` | `tests/test_doc_embeddings_orphan_prune.py` | 100 | the only test covering this pipeline |
| `rage/docs/*.md` | `docs/rage/` (6 of 11) | — | `pgvectorscale_memory_integration.md`, `EMBEDDING_SYSTEM.md`, `EMBEDDING_CASCADE_OPERATIONS.md`, `vectorsearch_pgvectorscale_embedding.md`, `rage_as_a_service.md`, `rage_system.md`, `summary.md` |
| `rage/corpus/docs-access.json` | `~/DeltaVerse/live/docs-access.json` (50,376 B) | — | input: the tier map, `AgenticPlace/DeltaVerse.git` @ `aad4cb5` |
| `rage/corpus/docs-map.mjs` | `~/DeltaVerse/scripts/docs-map.mjs` (9,784 B) | — | its generator; backend despite the `.mjs` extension — it runs in Node at build time and is never downloaded by a browser |
| `rage/corpus/rage-ingest.example.json` | `~/DeltaVerse/live/rage-ingest.json` (15,517 B) | — | output: diagnostics schema |

### What does not travel, and why

- **`utils/config.py` is not shipped.** Three scripts import it for one symbol,
  `PROJECT_ROOT` (its line 15). Importing the module executes python-dotenv,
  the yaml config loader and a `Config` class that reads `data/config/` and
  `models/` — the whole mindX configuration framework for a path constant. It
  becomes two lines in the extract.
- **`agents/memory_agent.py` is not shipped.** `ingest_reference_docs.py` line
  163 imports it for exactly one call, `save_timestamped_memory` at line 230 —
  2,342 lines of agent, plus `Config` and `aiofiles`, for one memory record.
  The call is replaced. Without that, the extract becomes a fork of mindX.
- **~1,350 lines of `memory_pgvector.py` are not shipped** — cost ledger, gödel
  choices, agent registry sync, catalogue lineage, IPFS offload stats. Its four
  heavy lazy imports (`hf_client` 2,869 lines, `resource_governor`,
  `llm/inference_budget`, `catalogue/events`) are all inside `try/except` and
  fail open, so dropping them is safe.
- **`scripts/db_installer.sh` is excluded** and named here so nobody hunts for
  the schema in it. It is the superseded legacy installer, visibly damaged (its
  5-line header block is duplicated four times), and its only vector work is
  `CREATE EXTENSION IF NOT EXISTS vector` against a database called
  `mindx_memory`, which is not the `mindx` database everything else uses.
- **`mindx_backend_service/main_service.py` is not forked.** 17,554 lines of
  FastAPI monolith. The RAGE read surface within it — `GET /api/rage/embed`,
  `GET /api/rage/embed/stats`, `POST /chat/docs` (around lines 13345–13400),
  the auto-embed loop at 11805–11829, the wisdom endpoints near 7145 — is
  reproduced as a small service file rather than copied.
- **`agents/cognition/wisdom_loader.py`** (517 lines, the JSONL→rows converter)
  is optional and not included by default: it pulls `store_belief` and the
  mindX `beliefs` table, and it is not needed to ingest the DeltaVerse corpus.

### Honest gaps in the upstream that this repository inherits

1. **There is no `.sql` file anywhere in `~/mindX`.** The `doc_embeddings` DDL
   exists only inline in Python. `rage/schema/doc_embeddings.sql` is
   **authored here** and is the one net-new file in the tree.
2. **`migrate_to_pgvector.py` is not runnable on a clean box.** It `INSERT`s
   into four tables — `memories`, `beliefs`, `godel_choices`, `agents` —
   whose DDL exists nowhere in `~/mindX`. It ships as the conversion
   *pattern*, labelled as such, not as a working tool.
3. **`requirements.txt` is trimmed, not copied.** The upstream file's line 46
   justifies `numpy` with *"rage/indexing.py"*; there is no `rage/` directory
   and no `indexing.py` anywhere in `~/mindX`. That comment is stale and is not
   carried forward. What is carried: `aiohttp>=3.13.5`, `asyncpg>=0.31.0`,
   `pgvector>=0.4.2`, `pypdf>=4.0.0`, `numpy>=2.2.6`. `psutil` is dropped with
   `resource_governor`.
4. **`live/rage-ingest.json` records a run that mostly failed.** dims 1024,
   tiers `{member 13, overlord 38, deployer 60, app 5, shadow-overlord 8, data
   97}`, kinds `{doc 124, data 97}`, **files 221 but chunks 72**, with a long
   `failures[]` of *"0 chunks embedded"* — the CPU-timeout / model-missing
   class of failure the code comments document at length. It ships as the
   diagnostics schema example and is captioned that way. It is not evidence of
   a healthy store.

### Licensing: MIT here is a first grant, not a relicense

**`~/mindX` has no LICENSE, COPYING or NOTICE file at its root** (`ls
LICENSE*` → no such file), and none of the eleven pipeline files carries an
SPDX header. There is therefore no existing grant to relicense *from*. Placing
these files under MIT in this repository is a **first grant by the same rights
holder** (Professor Codephreak / PYTHAI / AgenticPlace, matching the MIT header
already on `~/DeltaVerse/LICENSE`). That is clean — but it is stated that way
rather than described as a relicense.

**One exception to reconcile:** `tests/test_doc_embeddings_orphan_prune.py`
line 1 is `# SPDX-License-Identifier: Apache-2.0` — the only SPDX header on any
file in the set. A repo-level MIT with a file header saying Apache-2.0 is
exactly the inconsistency an auditor flags. The header is rewritten to MIT
before the file ships.

### Credential blocker, cleared before the first commit

`postgresql://USER:REDACTED@HOST:5432/DATABASE` appears literally
in four upstream files: `agents/memory_pgvector.py` line 11 (docstring) and
line 29 (`DB_DSN`, with no `os.getenv` fallback at all),
`scripts/migrate_to_pgvector.py` line 25, and
`scripts/install_pgvectorscale.sh` (as the baked default of
`${MINDX_DB_DSN:-…}`, repeated in its header comment). The same shape is in
`scripts/chain_price_keeper.py` line 33, which is not in the shipped set but
would be raked in by any directory-level copy.

In this repository every literal is replaced by `os.getenv("RAGE_DB_DSN")`
with no credential-bearing default, and the docstring is scrubbed. The
password is rotated on the host regardless, because the string is in upstream
git history.

Related: **`~/mindX/.env.new` is git-tracked** and carries four populated LLM
provider keys — mindX's `.gitignore` lists `.env`, `.env.local` and
`.env.*.local`, none of which match `.env.new`. Files are therefore copied
into this repository **by explicit path, never by directory**, and this
repository's `.gitignore` carries a `.env*` glob.

---

## 4. Repositories checked and deliberately excluded

| repository | pinned | why not here |
|---|---|---|
| `https://github.com/GATERAGE/RAGEnet.git` | `91091c3` | **Apache-2.0 with its own full LICENSE text**, author GATERAGE. Grepping every `.py` in `~/mindX` for `ragenet\|RAGEnet` returns **zero hits** — it is not a dependency of these ingestors, it is a sibling federation layer (RRF rank fusion over peers, stdlib-only, 5 modules, 18 tests). If it is ever wanted, it is vendored whole at `third_party/ragenet/` under its own Apache-2.0 with attribution, or depended on — never absorbed into an MIT tree. Its copyright line is still the unfilled boilerplate `Copyright [yyyy] [name of copyright owner]`, worth fixing upstream. |
| `https://github.com/Professor-Codephreak/gitmind.git` | `c4b379c` | Already MIT and self-consistent (`Copyright (c) 2026 Professor Codephreak / mindX`). Grepping its `.py` files for `pgvector\|doc_embeddings\|embedding` returns nothing — no coupling to this pipeline. It is a git monitor and backup tool, not an ingestor and not part of the site. Noted so the question is not reopened. |
| `~/DeltaVerse/interaction/` | `aad4cb5` | 532 files, including 494 three.js example ports and a whole vendored `ultimate-input-field` repo. **Not served** — repo-only. Out of scope for a mirror of what is served. |
| `~/DeltaVerse/vendor/*` top-level SDK bundles | `aad4cb5` | Nine files the live site does not serve: `ethers.umd.min.js` (6.16.0), `algosdk.min.js`, `solana-web3.iife.js` (1.98.0), `viem.bundle.mjs`, `preact.bundle.mjs`, `arweave.min.js` (1.15.7), `erc6492-validator.json`, `README.md`, `index.html`. The mirror's `www/vendor/` contains exactly `three/` and `mediapipe/` — 428 files live against 437 in the repo. Including them would import `algosdk.min.js`'s dangling reference to `algosdk.min.js.LICENSE.txt`, a webpack sidecar that was never copied — a notice violation acquired for nothing. |

---

## 5. Third-party runtime dependencies — declared, not vendored

Read off installed `dist-info` METADATA rather than assumed. Per the
clean-room policy these stay external dependencies because they are
server-side Python, never shipped to a browser, and are therefore not
relicensed by anything here:

| package | licence |
|---|---|
| `asyncpg` | Apache-2.0 |
| `aiohttp` | Apache-2.0 AND MIT |
| `pypdf` | BSD-3-Clause |
| `psutil` | BSD-3-Clause (dropped with `resource_governor`) |
| `pgvector` (python) | MIT |
| `python-dotenv` | not installed in the checked venv — **unverified**, and not a dependency of the extract |

Likewise `rage/install/install_pgvectorscale.sh` **fetches** rather than
vendors: it adds the PGDG apt repository and downloads the pinned Timescale
pgvectorscale `.deb` (`PGVS_VERSION` default 0.9.0) at run time. No pgvector or
pgvectorscale source enters this repository, so **no redistribution obligation
arises from the database layer at all**. Stated explicitly so nobody hunts for
a licence that was never owed. It does mean the installer breaches the
project's no-CDN posture by fetching third-party artifacts — noted as a
posture question, not a licence one.

---

## 6. Live-only content: what has no git provenance at all

Four things in this repository exist nowhere in any git history. Recorded
together because they are where the mirror stops being a mirror and becomes the
source of record:

| path | size | status |
|---|---|---|
| `www/engine/ngn/audio_rack.js` | 229,832 B | no commit in either repo; no `.xml` sidecar, unlike every sibling in `engine/ngn/` |
| `www/coinlogos/` | 697 M / 23,593 files | builder script is pinned; output never committed |
| `www/audio/` | 27 M / 66 files | generator is pinned at `d0215e7`; output never committed |
| `www/chainmarketcap.html`, `www/allchain.html` | 192,265 B + 612 B | absent from `~/DeltaVerse`; 2,592 lines of inline application logic with no history |

For these, **this repository is the first place the bytes are versioned.** That
is the strongest argument for it existing.
