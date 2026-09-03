# Licensing

**Repository:** `github.com/cryptoAGI/verse`
**Copyright holder:** Professor Codephreak / PYTHAI / AgenticPlace
**Status:** public repository; the site it publishes is already publicly served
at `deltaverse.pythai.net`.

This document states, per directory, which licence applies and why. It is
written to be followed without reading any code. If you are auditing this
repository, this file plus [`NOTICE`](NOTICE) is the whole story; everything
else is evidence.

---

## 1. The three licences, and which is the default

| File | Licence | Governs |
|---|---|---|
| [`LICENSE`](LICENSE) | MIT | Backend. The repository default. |
| [`LICENSE-APACHE`](LICENSE-APACHE) | Apache-2.0 | First-party client code, at the recipient's option |
| [`LICENSE-GPL`](LICENSE-GPL) | GPL-3.0-or-later | First-party client code, at the recipient's option |
| [`NOTICE`](NOTICE) | — | Attribution for every vendored third-party work |
| `LICENSES/` | — | Full texts of upstream licences that did not travel with the vendored bytes. **Not yet populated — see §8 item 12.** |

Both dual-licence texts were copied from the canonical local system copies
rather than retyped, because a mangled licence text is a real defect:

- `LICENSE-APACHE` is `/usr/share/common-licenses/Apache-2.0`
  (md5 `3b83ef96387f14655fc854ddc3c6bd57`). Everything from the title through
  `END OF TERMS AND CONDITIONS` is byte-identical to that copy — verified by
  `diff`. The only edit is inside the APPENDIX, which exists to be filled in:
  `Copyright [yyyy] [name of copyright owner]` became
  `Copyright 2026 Professor Codephreak / PYTHAI / AgenticPlace`.
- `LICENSE-GPL` is `/usr/share/common-licenses/GPL-3`, copied unmodified
  (md5 `d32239bcb673463ab874e80d47fae504`, unchanged after copying). The GPL
  text must not be altered at all; the how-to-apply boilerplate stays as the
  FSF wrote it.
- `LICENSE` reproduces the MIT body of `~/DeltaVerse/LICENSE` exactly, with the
  same copyright line, verified by `diff`. A scope note follows the licence
  text so nobody reads the default as a blanket grant.

---

## 2. The rule

Two lanes, decided by one question: **does a browser download this and execute
it?**

> **Client-exposed** — anything a browser downloads and executes: HTML, JS,
> MJS, WJS, WASM, shaders, service workers, inline `<script>`.
> → **`Apache-2.0 OR GPL-3.0-or-later`**
>
> **Backend** — anything that runs on a server or a developer's machine and is
> never shipped to a browser: ingestors, the embedding client, DDL, migration
> and conversion code, build scripts, server-side services.
> → **MIT**
>
> **Vendored third-party** — keeps its own upstream licence, always. Neither
> lane reaches it.
>
> **Data and generated output** — no separate grant; the repository `LICENSE`
> covers it as documentation.

Three clarifications that decide real files in this repository:

**Extension does not decide the lane; delivery does.** `scripts/docs-map.mjs`
is `.mjs` and is **backend** — it runs in Node at build time to generate the
tier map and is never fetched by a browser. `www/vendor/three/machine.mjs` is
also `.mjs` and is **client** — the browser imports it. `.wjs` is not a
standard extension, but `www/engine/ngn/periphery-frame.wjs` is served as
`text/javascript` via an nginx type mapping and loaded by `periphery.html` as
`<script src>`, so it is client code and any packaging or MIME configuration
must carry it or the periphery frame silently dies.

**Location does not decide authorship.** See §5.

**Inline is still code.** The site's application logic lives in inline
`<script>` blocks, not in linked files — `chainmarketcap.html` carries 2,592
lines of inline JS, `ollywoo.html` 1,018, `index.html` 690. The HTML pages
*are* the application, and they take the client lane in full.

---

## 3. Why these licences — in an auditor's terms

### 3.1 Client code: `Apache-2.0 OR GPL-3.0-or-later`

This dual grant exists to answer **client security concerns raised in an
audit**. Each half answers a different question, and the disjunction answers a
third.

**Apache-2.0 supplies the explicit patent grant and the NOTICE trail.**

- *Patent (§3).* Every contributor grants the recipient a perpetual,
  worldwide, royalty-free patent licence covering their contribution. MIT is
  silent on patents; a reviewer assessing patent exposure from executing this
  code in an end user's browser gets an express grant here rather than an
  argument about implied licence. §3 also carries the retaliation clause: sue
  over patents in this work and your patent licence terminates. That is
  defensive, and it is the clause corporate reviewers look for.
- *Attribution and provenance (§4).* Apache-2.0 requires the licence copy,
  retained notices, a statement of modification, and any upstream `NOTICE` to
  travel with every redistribution. This is exactly the trail an auditor asks
  for, and it is why §7 of this document treats missing upstream notices as
  defects to fix rather than as paperwork. The client surface here touches the
  **microphone** (`www/engine/frequency-source.js`, `www/ollywoo/monitor.js`,
  `www/ollywoo/voicey.js`) and the **camera** (`www/ollywoo/faicey.js`,
  through MediaPipe's FaceLandmarker). Code that asks for those permissions is
  precisely the code whose provenance must be traceable end to end.
- *Explicit trademark reservation (§6).* Nothing in the grant licenses the
  project's marks. This matters here because `www/gfx/` is original brand
  artwork; `www/coinlogos/` ships its addressing layer only — the 23,649
  third-party marks are NOT distributed here (§6.3, §8).

**GPL-3.0-or-later supplies copyleft and anti-tivoization.**

- *Copyleft (§5).* A downstream party who modifies this client code and
  conveys it must convey the corresponding source under the same terms. For
  code that executes in an end user's browser, that is the difference between
  a user being *able* to audit what runs on their machine and merely being
  *told* about it. It is the security property, not a philosophical
  preference.
- *Anti-tivoization / Installation Information (§6).* If this code is conveyed
  inside a User Product — a Tauri2 handheld build, a kiosk, an embedded
  appliance — GPL-3.0 requires the Installation Information needed to install
  modified versions on that device. Locked-down hardware cannot be used to
  hand a user "source" they are forbidden to run. Given this project ships a
  Tauri2 handheld lane, this clause is load-bearing, not theoretical.
- *Patent, again (§11).* GPL-3.0 carries its own patent grant and its own
  anti-discriminatory-patent-deal provisions, so the copyleft branch does not
  give up the protection the Apache branch provides.
- *`-or-later`.* Recipients may use a later GPL version. Without it, the work
  is frozen at v3 and cannot be combined with future GPL code.

**`OR` means the recipient chooses.** The SPDX expression
`Apache-2.0 OR GPL-3.0-or-later` is a disjunction: a downstream party picks
**one** licence and complies with that one. They are not required to satisfy
both. This is deliberate, and it resolves a real incompatibility:

- Apache-2.0 alone cannot be combined into a GPLv2-only project.
- GPL-3.0 alone excludes anyone who must ship proprietary derivatives.
- Offering both lets a permissive integrator take the Apache branch and take
  the patent grant with it, while a copyleft-aligned integrator takes the GPL
  branch and keeps the anti-tivoization guarantee. Nobody is forced into the
  other's model, and the project keeps both properties on the record.

One direction is worth stating because it is asymmetric: Apache-2.0 code may
be incorporated into a GPL-3.0 work, but not the reverse. Every vendored
dependency on the client surface (MIT, ISC, BSD-3-Clause, CC0, Apache-2.0) is
one-way compatible **into both branches**. Nothing GPL-only, AGPL, LGPL,
CC-BY-NC or proprietary is vendored anywhere in the client tree. **The dual
licence works.** The only exceptions are four typeface files and are carved
out explicitly in §6.

### 3.2 Backend code: MIT

MIT here is a **deliberate strategic release**, not a default that nobody
examined.

The backend is the RAGE ingestion stack: the `doc_embeddings` schema, the
three-source embedding cascade, the chunker and upsert with tail-orphan prune,
the DiskANN-with-HNSW-fallback pattern, and the pgvectorscale installer. The
intent is maximum downstream latitude — adoption, forking, embedding into
commercial products, no notice burden beyond the copyright line, no copyleft
obligation reaching a downstream operator's own service code. Nothing here
executes in a third party's browser, so the patent-grant and anti-tivoization
arguments of §3.1 do not apply: there is no end user whose device is being
locked down and no untrusted execution context to make auditable. The
asymmetry between the two lanes is the point.

**One fact an auditor must be told plainly.** `~/mindX` has **no `LICENSE`, no
`COPYING` and no `NOTICE` file at its root** — verified, `ls` returns "No such
file or directory". None of the ingestor files carries an SPDX header. So
placing these files here under MIT is a **first grant by the same author**,
not a relicense of an existing grant. There is no prior licence to relicense
*from*. That is clean — the rights holder is granting rights he holds — but it
must be described accurately, and §7.6 records the one file whose existing
header contradicts it.

---

## 4. Per-directory table

Paths are repository-relative and assume the live docroot is published at
`www/`. If it is published at the repository root instead, drop the `www/`
prefix; nothing else changes.

**Legend** — `DUAL` = `Apache-2.0 OR GPL-3.0-or-later` · `MIT` = repository
`LICENSE` · `UPSTREAM` = keeps its own licence, see `NOTICE` · `DATA` = not
software, covered by repository `LICENSE` as documentation · `CARVE-OUT` = not
covered by any repository licence, see §6.

### 4.1 First-party client surface

| Path | Licence | Why |
|---|---|---|
| `www/*.html` (12 root pages: `404`, `allchain`, `chainmarketcap`, `codephreak`, `docsplayer`, `docsreader`, `index`, `look`, `map`, `ollywoo`, `periphery`, `voices`) | **DUAL** | These pages *are* the application — the logic is inline `<script>`, not linked files. All first-party: grepped every one for `@license` / `copyright` / "adapted from" / "based on"; zero third-party attribution markers. Browser downloads and executes them. |
| `www/engine/frequency-source.js` | **DUAL** | First-party (`/*! DeltaVerse — FrequencySource`). Synthetic oscillator bank plus opt-in `getUserMedia({audio})` → `AnalyserNode`. **Touches microphone permission** — the exact code the patent-grant and copyleft rationale in §3.1 is aimed at. |
| `www/engine/ngn/*.js` (15 first-party substrate/expression modules) | **DUAL** | Every one opens `/*! DeltaVerse nGn — …`. Loaded as classic `<script src>` with a `?v=` cache key by `index`, `periphery`, `map`, `docsreader`, `docsplayer`, `chainmarketcap`. **Exception:** `audio_rack.js` in this same directory is mixed-licence — see §4.3. |
| `www/engine/ngn/periphery-frame.wjs` | **DUAL** | The single `.wjs` on the site: DeltaVerse's own WebGL sub-lane extension of the `.js` lane, owning a GL context and GLSL source. Served as `text/javascript`; executable client code despite the non-standard extension. |
| `www/engine/ngn/wordpress-reader.js` | **DUAL** | First-party, 127 lines. Referenced by **no** page here — it is served for third parties to paste into a WordPress `custom_html` widget. It runs on **other people's sites**, which makes the patent grant and the copyleft choice *more* load-bearing here than anywhere else in the repository, not less. |
| `www/ollywoo/*.js` (`adapter`, `akeu`, `faice`, `faicey`, `monitor`, `uif`, `voicey`) | **DUAL** | Seven first-party ES modules. `faicey.js` drives the **camera** (MediaPipe FaceLandmarker); `monitor.js` and `voicey.js` drive the **microphone**. `uif.js` is a from-scratch dependency-free port of an MIT React component — behaviour derived, code rewritten, so first-party; ancestry recorded in `NOTICE` §1.11. |
| `www/nGn/ultimate-input/ultimate-input.js` | **DUAL** | Clean-room custom-element rewrite of an MIT React component: React removed, 4 docks → 9 stations, props → attributes plus a `dv:input` event contract, terminal history added (all recorded in `IMPORT.md`). Substantially new expression. MIT ancestry carried into `NOTICE`, not dropped. |
| `www/vendor/three/machine.mjs` | **DUAL** | **Sits under `vendor/` but is DeltaVerse-authored.** `/*! DeltaVerse three.js machine — modular tier loader`. See §5. |
| `www/vendor/**/index.html` (49 folder guards) + `www/ollywoo/index.html` | **DUAL** | Generated `DV-FOLDER-GUARD` stubs, 1,932 B each, each carrying a real inline `<script>` calling `location.replace('/')`. First-party executable client code despite living inside `vendor/`. See §5 and §7.5. |
| `www/pages/periphery.css` | **DUAL** | The only `.css` on the site; everything else styles inline. First-party. Not executable, but the browser downloads it and it is part of the client surface the audit covers. |

### 4.2 First-party backend

| Path | Licence | Why |
|---|---|---|
| `rage/ingest_deltaverse_docs.py` | **MIT** | The cleanest ingestor and the one that ingests this project's own corpus. Carries the **only** copy of the `doc_embeddings` DDL — `vector(1024)`, PK `(doc_name, chunk_idx)` — and the DiskANN → HNSW graceful-degradation path. Server-side; never reaches a browser. |
| `rage/memory_pgvector.py` | **MIT** | The engine every ingestor calls: embedding-model registry, three-source embedding client, chunker, `ON CONFLICT` upsert, tail-orphan prune, semantic search. **See §7.1 — carries a hardcoded credential that must be removed before publication.** |
| `rage/ingest_reference_docs.py`, `embed_docs.py`, `migrate_to_pgvector.py` | **MIT** | Reference-corpus ingest with the THOT chunk ladder; batch backfill; file-JSON → Postgres conversion. All server-side. `migrate_to_pgvector.py` ships as a **conversion pattern, not a working tool** — the four tables it INSERTs into have no DDL anywhere in the source repository. |
| `rage/install_pgvectorscale.sh` | **MIT** | Self-contained bash, no Python imports. Fetches the PGDG repo and the pinned Timescale `.deb` at run time and vendors neither — so **no redistribution obligation arises from the database layer at all**. Stated in `NOTICE` §3 so nobody hunts for a licence that was never owed. |
| `rage/logging_config.py`, `rage/reference_corpus.py` | **MIT** | Must travel: `get_logger()` is the only hard module-level import of `memory_pgvector.py`; `reference_corpus.py` carries the gating rules both the ingest and retrieval paths consult and is stdlib-only by design. |
| `scripts/docs-map.mjs` | **MIT** | Generates the tier map the ingestor consumes. **`.mjs`, but backend** — it runs in Node at build time and is never downloaded by a browser. The clearest illustration that extension does not decide the lane. |
| `scripts/render-listen.mjs`, `scripts/guard-folders.mjs`, `scripts/coinlogos-index.py` | **MIT** | Build-time generators. Their *output* is licensed separately: see `www/audio/` (DATA), the folder guards (DUAL, §5) and `www/coinlogos/` (UPSTREAM, §4.4). |
| `services/` (if published — `cmc-proxy.mjs`, `/docsplayer/*`, `/voicey/*`) | **MIT** | Server-side services. **Not present in the mirror and not yet scanned. See §7.2 — `cmc-proxy.mjs` is known to hold a live API key server-side.** |

### 4.3 The one mixed-licence file

| Path | Licence | Why |
|---|---|---|
| `www/engine/ngn/audio_rack.js` | **DUAL** (first-party app layer) **+ UPSTREAM MIT** (bundled React 18.3.1, ReactDOM, scheduler, react-jsx-runtime, and dreamknob 1.1.4) | 229,832 B of esbuild output loaded by `voices.html`, `docsreader.html` and `docsplayer.html`. A first-party "dreamknob rack" React island statically bundled with its dependencies. The dual grant reaches the first-party layer only; the bundled libraries keep their MIT. **`NOTICE` §1.8 and §1.9 carry both.** See §7.3 — dreamknob's MIT notice is missing from the served bytes, and that is a live attribution gap this repository fixes. |

### 4.4 Vendored third-party

| Path | Licence | Why |
|---|---|---|
| `www/vendor/three/build/`, `www/vendor/three/addons/` | **UPSTREAM — MIT** (three.js authors) | The largest client-exposed vendored surface: 360 addon modules and 4 minified builds, each build carrying an `SPDX-License-Identifier: MIT` header. Spot-checked `OrbitControls.js` and `FXAAShader.js` — verbatim upstream, no edits. `www/vendor/three/LICENSE` is present in-tree and is **the only licence file in the entire 758 MB docroot**. Two revisions ship side by side (r184 core, r0.182 webgpu/tsl) — recorded in `NOTICE` §1.1. Do **not** restamp this tree DUAL even though it is client-exposed. |
| `www/vendor/three/addons/libs/lil-gui.module.min.js` | **UPSTREAM — MIT** (George Michael Brower) | **A separate copyright holder hiding inside `three/addons`.** Not covered by three.js's own `LICENSE`. A blanket "vendor/three is MIT three.js authors" line would misattribute it. Its own header names the licence but the MIT text is not reproduced — supplied at `LICENSES/MIT-lil-gui.txt`. |
| `www/vendor/three/addons/libs/potpack.module.js` | **UPSTREAM — ISC** (Vladimir Agafonkin / Mapbox) | The second foreign copyright inside `three/addons`. **ISC, not MIT** — a different licence text, so it cannot be folded into the three.js row. The file already carries a good provenance header; the missing permission notice is supplied at `LICENSES/ISC-potpack.txt`. |
| `www/vendor/three/addons/loaders/EXRLoader.js` | **UPSTREAM — MIT wrapper + BSD-3-Clause ×2 inline** | TinyEXR (Syoyo Fujita) and OpenEXR (Industrial Light & Magic) notices are reproduced **in full inside the file**, lines 15–80. This is the correct pattern and the model the rest of the tree should follow. No action needed. |
| `www/vendor/mediapipe/` (`vision_bundle.mjs`, `wasm/*.js`, `wasm/*.wasm`) | **UPSTREAM — Apache-2.0** (Google / MediaPipe Authors; TFLite; XNNPACK BSD-3-Clause; Emscripten MIT/NCSA) | The site's only two `.wasm` files, ~19 MB the browser executes. **The licence text was entirely missing from the served bytes and is added here.** See §7.4 — this is the single clearest obligation gap on the client surface. |
| `www/nGn/binary-clock/*.js` | **CARVE-OUT pending decision** — declared "License: BANKON" | Vendored, **not** rewritten: `IMPORT.md` records that the only change from upstream is removal of a Google Fonts CDN injection. So the first-party rule does not reach it by authorship, and BANKON has no published text anywhere. See §6, item **C4** — this needs an operator decision, not an assumption. |
| `www/coinlogos/logos/` | **NOT DISTRIBUTED** — the images are not in this repository | The analysis below is retained because it is the *reason* they are absent: 23,649 files across mixed upstream terms (MIT / CC0-1.0 / Apache-2.0 / three recorded only as "open"), and the marks remain the trademarks of the projects they represent. Redistributing the addressing layer conveys no mark. Resolve images from the live host or by CID (`ipfs-map.json`). |

### 4.5 Data, documentation and generated output

| Path | Licence | Why |
|---|---|---|
| `www/engine/**/*.xml` (18 sidecars, one per module) | **DATA** (repository `LICENSE`) | The per-module `<doc>` convention from the two-lane policy. Publicly fetchable and first-party, but declarative: a browser downloads them only if asked and nothing executes them. Ship them with the code they document; they are not part of the executable surface. |
| `www/engine/ngn/periphery-menus.json`, `www/ollywoo/personas.json`, `www/audio/**/manifest.json`, `www/gfx/**/site.webmanifest` | **DATA** | Configuration and content fetched at run time, not code. No patent or copyleft question arises, so they stay out of the dual list. |
| `www/audio/` (40 `.opus` parts, ~24 MB, 5 documents × 5 voices) | **DATA** — generated output | Machine-rendered by `scripts/render-listen.mjs` with espeak-ng and opusenc, consumed by `doc-audio.js`. Generated first-party output: not code and not authored media. The **generator** is MIT (§4.2). `www/audio/README.txt` records the retention policy and states "nothing here is user data". Regenerable — see §9. |
| `www/gfx/` (25 files) | **DUAL** | Original DeltaVerse and ChainMarketCap brand artwork — `favicon.ico`, `gfx/fav/` (including the site's only `.svg`), `gfx/chainmarketcap/` marks, `og-deltaverse.jpg`, `og-allchain.jpg`, `allchain-logo.png`. Travels with the client licence. **Note:** this is the one first-party class where **trademark**, not copyright, is the operative restraint on downstream reuse — Apache-2.0 §6 reserves marks expressly. |
| `www/robots.txt`, `www/sitemap.xml`, `www/llms.txt`, `www/deltaverse-repos.txt` | **DATA** | Site metadata. |
| `www/coinlogos/SOURCES.md`, `www/coinlogos/report.md` | **DATA** — third-party provenance record | **Must ship verbatim** alongside the images. They are the evidence for `NOTICE` §2.1. |
| `www/docsreader-src/` | **DATA** | Contains exactly one file: `README.md`. See §9 — the directory name promises source that is not there. |
| `www/assets/` | — | **Completely empty.** 0 files, 0 subdirectories. Do not create a tree here to match an expectation; there is nothing to put in it. |

---

## 5. `vendor/` is not a licence boundary

This is the trap most likely to produce a wrong answer, so it gets its own
section.

Any rule of the form *"everything under `vendor/` keeps its upstream licence"*
**mislicenses first-party DeltaVerse code as three.js MIT.** Three groups sit
under `vendor/` and are not vendored at all:

| Path | Actually |
|---|---|
| `www/vendor/three/machine.mjs` | First-party. `/*! DeltaVerse three.js machine — modular tier loader`. Dynamic-imports the vendored builds and selects the webgl / webgpu / webcpu tier. → **DUAL** |
| `www/vendor/three/MANIFEST.json` | First-party. The only in-tree record of *why* the three.js tiers are cut as they are. → **DATA** |
| `www/vendor/**/index.html` (49 files) | First-party. Generated `DV-FOLDER-GUARD` redirect stubs with real inline `<script>`. → **DUAL** |

The reverse error is just as easy: `www/vendor/three/addons/libs/lil-gui.module.min.js`
and `potpack.module.js` sit *inside* the three.js tree but belong to different
copyright holders under different licences (MIT/Brower and ISC/Agafonkin), and
`www/vendor/three/addons/fonts/` is not code at all and is carved out entirely
(§6).

**Decide the licence of a file by its header and its authorship, never by its
directory.** The SPDX headers specified in §10 exist so that this question
never has to be asked twice.

One more thing the guards get right, worth preserving verbatim when they are
republished: their own comment states that the redirect is **cosmetic (L1) and
NOT a security boundary**. Keep that sentence. In a public repository it stops
a reader mistaking a `location.replace('/')` for access control.

---

## 6. Carve-outs — works no repository licence covers

The repository `LICENSE`, `LICENSE-APACHE` and `LICENSE-GPL` do **not** purport
to govern the following. Claiming otherwise would be a false statement of
terms, which is a worse defect than a missing notice.

**C1 — MgOpen typefaces.** `www/vendor/three/addons/fonts/helvetiker_regular`,
`helvetiker_bold`, `optimer_regular`, `optimer_bold` (`.typeface.json`).
Copyright (c) 2004 by MAGENTA Ltd. Two clauses defeat the dual grant: the Font
Software may be sold as part of a larger package but **no typeface may be sold
by itself**, and modifications must be renamed. That is a field-of-use
restriction; **GPL-3.0 §7 does not permit adding it**, so these four cannot be
conveyed under GPL-3.0-or-later. Redistribution as part of the larger package
*is* permitted, so shipping them is fine — the licence text is embedded inside
each JSON and therefore already travels.

**C2 — SIL OFL typefaces.** `gentilis_regular` and `gentilis_bold`
(`.typeface.json`). Copyright (c) 2003–2008 SIL International, Reserved Font
Names "Gentium" and "SIL". OFL 1.1 **clause 5** is explicit: the Font Software
"must be distributed entirely under this license, and must not be distributed
under any other license." Clause 2 permits bundling in a larger work provided
the notice and licence travel, which they do — inside the JSON.

> **Cheapest resolution for C1 and C2:** if nothing on the live site actually
> loads a `FontLoader` typeface, delete
> `www/vendor/three/addons/fonts/` and both carve-outs disappear. **Operator
> decision required** — see §8, item 5.

**C3 — `www/ollywoo/facecap.glb`.** The site's only `.glb`, loaded at
`ollywoo.html:285` as the morph-target head. Repacked (`"generator":"gltfpack 0.16"`),
and `strings` finds no copyright, author, licence or creator field. It matches
the three.js examples asset, whose models carry **per-asset credits distinct
from three.js's MIT** (facecap is credited upstream to the Face Cap iOS app,
not to the three.js authors). Nothing local establishes a grant.

**C4 — `www/nGn/binary-clock/*.js`, declared "License: BANKON".** `binary-clock.js`
line 10 reads literally `// License: BANKON`; the README says "binaryclock (c)
2025 Gregory L. Magnusson BANKON License". Grepping the whole tree for BANKON
licence **text** finds only references *to* it (`docs/links.md:223`,
`GNUGUI/gnugui.md:102`) — no terms anywhere. This is vendored, not rewritten,
so the first-party rule does not reach it. A licence identified only by name
grants nothing an auditor can rely on, and a public repository cannot silently
absorb it under Apache/GPL.

**C5 — `www/vendor/mediapipe/face_landmarker.task`.** 3,758,596 B of trained
model weights the browser downloads and executes through `FaceLandmarker`.
Google licenses MediaPipe **model bundles** under their own model-card terms,
which are **not** necessarily the library's Apache-2.0. No model card, licence
or version accompanies the file. Do not assume the code licence reaches the
weights.

---

## 7. Third-party notice obligations this repository discharges

The audit's real findings were **missing notices, not incompatible licences**.
Exactly **one** licence file existed in the entire 758 MB docroot:
`www/vendor/three/LICENSE`. Everything below is a defect this publication
fixes, in `NOTICE` and in the `LICENSES/` directory it references.

**7.1 — `BLOCKER`: hardcoded production credential in the backend.** The live
Postgres DSN `postgresql://USER:REDACTED@HOST:5432/DATABASE`
appears literally in `agents/memory_pgvector.py` (line 11 docstring **and**
line 29, with no `os.getenv` fallback), `scripts/migrate_to_pgvector.py:25`,
and `scripts/install_pgvectorscale.sh` (lines 28 and 33, where it is the
env-overridable default). The three ingestor scripts hold no DSN of their own
but reach it transitively via `get_pool`. Publishing the backend — which is
the point of the release — publishes the credential. **Replace every literal
with `os.getenv("MINDX_DB_DSN")` carrying no credential-bearing default, scrub
the docstring, and rotate the `mindx` role's password**, since the string is
already in a git history. Separately, `~/mindX/.env.new` is **git-tracked and
holds four populated LLM provider API keys** — the `.gitignore` patterns
`.env`, `.env.local`, `.env.*.local` do not match `.env.new`. Assume those
keys are public and rotate them. Copy the ingestors **by explicit path, never
by directory**, and put `.env*`, `*.key` and `secrets.json` in this
repository's `.gitignore` on the first commit.

**7.2 — Server-side services were never scanned.** `services/cmc-proxy.mjs` is
known by `chainmarketcap.html`'s own comment to hold a live CoinMarketCap API
key server-side. It and the `/docsplayer/*` and `/voicey/*` backends live
outside the docroot and are absent from the mirror. **If they ship in this
repository, scan them first.** This is a scope gap, not a clean bill of health.

**7.3 — dreamknob's MIT notice is missing from live bytes.**
`www/engine/ngn/audio_rack.js` bundles dreamknob 1.1.4 (MIT, Copyright (c)
2026 Dreamodus Software Inc., confirmed from
`~/mindX/mindx_backend_service/rack/node_modules/dreamknob/LICENSE` and the
vendored `dreamknob-1.1.4.tgz`) but its trailing "Bundled license
information:" block lists **only** the four React licences. MIT requires the
copyright notice and permission notice in all copies. → fixed in `NOTICE`
§1.9.

**7.4 — MediaPipe ships with no licence at all.** `vision_bundle.mjs` grepped
for "copyright", "apache" and "licen[cs]e" returns **zero** matches; the two
`.wasm` loaders are bare Emscripten output; `www/vendor/mediapipe/` holds no
LICENSE and no README, and the repository's `vendor/README.md` documents only
ethers/algosdk/solana/arweave — MediaPipe is not in that table at all.
Apache-2.0 §4 requires the licence copy and any upstream NOTICE to travel with
redistribution in **any** medium, source or object form. ~19 MB of Apache-2.0
binary that a browser executes is the single clearest obligation gap on the
client surface. → fixed in `NOTICE` §1.7.

**7.5 — All-rights-reserved notices inside third-party trees.** All 49
`www/vendor/**/index.html` folder guards carry
`<meta name="copyright" content="© 2026 DeltaVerse — OVERLORD. All rights reserved.">`,
sprayed through `vendor/three/`, `vendor/three/addons/*/`, `vendor/mediapipe/`
and `vendor/mediapipe/wasm/`. A first-party all-rights-reserved claim sitting
inside an MIT and Apache-2.0 tree **destroys the licence boundary an auditor
needs to draw**, and reads — wrongly — as a proprietary claim over three.js
and MediaPipe. **Required action:** regenerate the guards via
`scripts/guard-folders.mjs` with the meta replaced by the SPDX header from
§10.1. Cheap to fix, loud if left.

**7.6 — One backend file's header contradicts the repository licence.**
`tests/test_doc_embeddings_orphan_prune.py` line 1 is
`# SPDX-License-Identifier: Apache-2.0` — the only SPDX header on any file in
the ingestor set. It is also the **only** test covering this pipeline.
Shipping it under a repository-level MIT while its header says Apache-2.0 is
exactly the inconsistency an auditor flags. **Rewrite the header to
`# SPDX-License-Identifier: MIT`** to match §3.2, or state the exception here.
Do not leave it unreconciled.

**7.7 — Missing licence texts, supplied.** lil-gui (MIT, cited but text not
reproduced), potpack (ISC, cited but permission notice not reproduced), React
(header refers to a LICENSE file not in the bundle), and every coinlogos
upstream (**not one** upstream LICENSE travelled with 23,649 images; MIT and
Apache-2.0 both require it). → all supplied under `LICENSES/`, indexed from
`NOTICE`.

**7.8 — Trademark, which is not a licence question at all.** `coinlogos`'s own
`SOURCES.md` states the exposure correctly and it is carried verbatim into
`NOTICE` §2.1: *"An open repo license is permission to redistribute the file,
not permission to imply endorsement."* This will be the loudest item in any
audit simply because it is 92% of the repository, and no open-source licence
resolves it.

**7.9 — Clean-room policy escapes (no obligation, but an audit finding).**
Five vendored three.js addons fetch from a CDN at run time —
`RapierPhysics.js` (skypack), `JoltPhysics.js` (jsdelivr), `3DMLoader.js`,
the two webxr input-profile files, and `inspector/ui/Style.js`, which
`@import`s Google Fonts and is **the only third-party network beacon left in
the docroot**. Nothing is redistributed, so no notice is owed — but for an
audit motivated by client security, an unreviewed remote dependency is a
finding regardless of licence. Listed in `NOTICE` §6.

**7.10 — Honest negative findings.** No service workers exist anywhere on the
site (grepped), so there is no offline-cache surface to license. The Draco
decoder and Basis/KTX2 transcoder (both Apache-2.0) are **not** vendored, so
no obligation arises from them. `fflate.module.js`, imported by
`EXRLoader.js:12`, is **absent from both vendor trees** — no fflate bytes are
redistributed and none owed. Nothing GPL-only, AGPL, LGPL, CC-BY-NC or
proprietary is vendored anywhere in the client tree.

---

## 8. Decisions the operator must make before publishing

Ordered by consequence. None of these should be resolved by assumption.

1. **Strip the credentials.** §7.1. Blocking. Rotate the Postgres password and
   the four provider API keys on the assumption both are already public.
2. **Resolve BANKON** (§6 C4). Two clean options, and it must be one of them
   because the holder is the repository owner and it is his to restate:
   (a) publish the BANKON licence text into `LICENSES/` and let the two files
   keep it, or (b) explicitly relicense `binary-clock.js` and
   `binary-converter.js` as `Apache-2.0 OR GPL-3.0-or-later` and record the
   decision in `NOTICE`. **Do not ship with a licence that names itself and
   grants nothing.**
3. **Establish `facecap.glb`'s terms** (§6 C3) against the three.js repository's
   own asset credits, or replace the model.
4. **Look up `face_landmarker.task`'s model-card terms** (§6 C5) at Google AI
   Edge. Do not infer them from the library's Apache-2.0.
5. **Decide the fonts** (§6 C1, C2): keep them with the carve-out as written,
   or delete `www/vendor/three/addons/fonts/` if no `FontLoader` typeface is
   actually loaded. Deleting is cheaper than defending.
6. **Reconcile the coinlogos source list.** `SOURCES.md` and `report.md`
   disagree: `report.md` lists bgd-labs/web3-icons (536, MIT) and
   polkadot-js/apps (283, Apache-2.0), while `SOURCES.md` says polkadot-js was
   "registered in the build but never ran". `NOTICE` currently over-discloses
   by listing both. Also **name the three "open" sources' actual licences** —
   an unnamed licence is not a verified one.
7. **Reconcile `tests/test_doc_embeddings_orphan_prune.py`'s Apache-2.0
   header** with the MIT backend grant (§7.6).
8. **Regenerate the 49 folder guards** without the all-rights-reserved meta
   (§7.5).
9. **Decide whether RAGEnet is vendored or depended on.** If vendored, it
   keeps its own Apache-2.0 and its `LICENSE` file — it is a separate
   organisation's released package and must not be absorbed into an MIT tree.
   Note that RAGEnet is **not a dependency of these ingestors**: grepping every
   `.py` in `~/mindX` for `ragenet|RAGEnet` returns zero hits. It is a sibling
   federation layer. Include it only if that layer is wanted.
10. **Decide the payload.** `coinlogos` (697 MB) and `audio` (24 MB) are 95% of
    the repository against a stated 10 MB IPFS budget. The audio is
    regenerable from `scripts/render-listen.mjs`; the coinlogos images are not,
    but they are the piece carrying the heaviest third-party obligations. This
    is a packaging decision with licensing consequences, which is why it is
    here.
12. **Populate `LICENSES/`.** `NOTICE` references ten upstream licence texts
    that must accompany the vendored bytes. **The directory does not exist
    yet**, so those references currently dangle. Copy each text from a verified
    source — never retype one from memory; a mangled licence text is a real
    defect. Status of each:

    | Target file | Source | Status |
    |---|---|---|
    | `Apache-2.0-mediapipe.txt` | `/usr/share/common-licenses/Apache-2.0` | **available locally** (md5 `3b83ef96…`) |
    | `Apache-2.0-polkadot-js-apps.txt` | same canonical text | **available locally** |
    | `CC0-1.0.txt` | `/usr/share/common-licenses/CC0-1.0` | **available locally** |
    | `MIT-dreamknob.txt` | `~/mindX/mindx_backend_service/rack/node_modules/dreamknob/LICENSE` | **available locally**, verbatim, correct copyright line already present |
    | `MIT-react.txt` | github.com/facebook/react `LICENSE` | **must fetch** |
    | `MIT-lil-gui.txt` | github.com/georgealways/lil-gui `LICENSE` | **must fetch** — the copyright line is not asserted anywhere locally |
    | `ISC-potpack.txt` | github.com/mapbox/potpack `LICENSE` | **must fetch** — no ISC template exists in `/usr/share/common-licenses/` |
    | `MIT-trustwallet-assets.txt` | github.com/trustwallet/assets `LICENSE` | **must fetch** |
    | `MIT-bgd-labs-web3-icons.txt` | github.com/bgd-labs/web3-icons `LICENSE` | **must fetch** |
    | `NOTICE-mediapipe.txt` | google-ai-edge/mediapipe upstream `NOTICE` | **must fetch** |

13. **Decide the origin IP.** `map.html` lines 255 and 257 publish
    `168.231.126.58` — deliberately, with prose explaining the default vhost.
    It is already public and trivially resolvable, so it is not a blocker. But
    committing it to a public repository is a different act from serving it: it
    survives a host migration, lands in search and in git history, and hands a
    scanner a direct-to-origin target that bypasses any future proxy. A
    deliberate keep-or-cut, not a default.

---

## 9. Where the authoritative source lives

An auditor tracing provenance needs to know this, and it is counterintuitive:
**the repository is not the source for most of the pages.**

Ten of the twelve live root HTML pages are **absent** from `~/DeltaVerse`
(`404`, `allchain`, `chainmarketcap`, `codephreak`, `docsplayer`, `docsreader`,
`look`, `map`, `periphery`, `voices`), and `index.html` differs (repository
13,356 B vs live 57,409 B). Only `ollywoo.html` is byte-identical. Since the
application logic is inline, **the live docroot / mirror is the only source**
for that code. Four pages (`docsreader`, `docsplayer`, `codephreak`, `look`)
and `doc-reader.js` and `wordpress-reader.js` come from
`~/mindX/mindx_backend_service/deltaverse/`, not from DeltaVerse at all.
`engine/ngn/audio_rack.js` exists **only** on the live server — absent from
both repositories, with no commit anywhere.

This does not change any licence conclusion — authorship, not location,
decides the lane — but it means **a provenance claim citing only a DeltaVerse
commit SHA would be wrong for most of the client surface**. Cite the live
docroot where it is authoritative, and note that at the time of this writing
the DeltaVerse and mindX working trees both carry uncommitted modifications to
files in this set, so a bare SHA does not reproduce the published bytes.

Three directories promise more than they hold, stated so nobody hunts:
`www/assets/` is **completely empty**; `www/docsreader-src/` contains **only a
README**, no source; and `nGn/cycle.html` is **not deployed** — the live `nGn/`
is only `binary-clock/` and `ultimate-input/`.

---

## 10. SPDX header convention

Every first-party source file carries a machine-readable header. This is what
makes §5's rule enforceable rather than aspirational: a tool can verify it, and
a reader never has to guess from a directory name.

### 10.1 First-party CLIENT files — two lines

```
// SPDX-License-Identifier: Apache-2.0 OR GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Professor Codephreak / PYTHAI / AgenticPlace
```

### 10.2 First-party BACKEND files — two lines

```
# SPDX-License-Identifier: MIT
# SPDX-FileCopyrightText: 2026 Professor Codephreak / PYTHAI / AgenticPlace
```

The identifier line is mandatory; the copyright line is strongly recommended
and required on any file that will be redistributed on its own.

### 10.3 Comment syntax per file type

| Type | Lane | Syntax | Placement |
|---|---|---|---|
| `.js` `.mjs` `.jsx` `.wjs` | client | `//` | **First two lines of the file**, above any existing `/*! DeltaVerse nGn — … */` banner. Do not replace the banner; it carries the module's identity. |
| `.mjs` build scripts | backend | `//` | First two lines. `scripts/docs-map.mjs` takes the **MIT** header despite the `.mjs` extension — the lane follows delivery, not extension. |
| `.html` | client | `<!-- -->` | Immediately **after** the `<!doctype html>` line. Never before it — a comment ahead of the doctype risks quirks mode in some parsers. |
| `.css` | client | `/* */` | First two lines. |
| `.py` | backend | `#` | First two lines, or immediately after the shebang if one is present. |
| `.sh` | backend | `#` | Immediately **after** the shebang — never above it, or the kernel will not find the interpreter. |
| `.xml` sidecars | data | `<!-- -->` | Immediately after the `<?xml … ?>` declaration. |
| `.md` | data | `<!-- -->` | Top of file. Optional; the repository `LICENSE` covers documentation. |
| GLSL inside JS | client | — | Covered by the host `.js`/`.wjs` file's header. Do not add a second header inside a template literal. |

### 10.4 Files that cannot carry a header, and the fallback

**Cannot carry a comment at all:**

- **`.json`** — the JSON grammar has no comment syntax. This is the important
  one: `periphery-menus.json`, `personas.json`, `MANIFEST.json`, every
  `manifest.json` and `site.webmanifest`, and the six `.typeface.json` fonts.
- **Binary formats** — `.png`, `.ico`, `.jpg`, `.wasm`, `.opus`, `.glb`,
  `.task`. Some of these have metadata containers, but writing licence data
  into them is not readable by any standard tool and is destroyed by
  regeneration.

**Technically can, but do not rely on it:**

- **`.svg`** is XML and accepts `<!-- -->` and a `<metadata>` block. The site
  has exactly one (`gfx/fav/favicon.svg`). A comment there is fine, but it is
  routinely stripped by optimisers, so treat the sidecar as authoritative.

**Fallback — REUSE-style, in two tiers:**

**Tier 1 — per-file `.license` sidecar**, for individually significant files.
Create `<filename>.license` beside the file, containing exactly the header
lines that would otherwise be inline:

```
www/vendor/three/MANIFEST.json.license
www/gfx/fav/favicon.svg.license
www/vendor/mediapipe/face_landmarker.task.license
www/ollywoo/facecap.glb.license
```

For example, `www/vendor/three/MANIFEST.json.license` contains:

```
SPDX-License-Identifier: Apache-2.0 OR GPL-3.0-or-later
SPDX-FileCopyrightText: 2026 Professor Codephreak / PYTHAI / AgenticPlace
```

(no comment markers — a `.license` file is plain text). For the two carve-out
assets the sidecar states the carve-out instead:

```
SPDX-License-Identifier: LicenseRef-Undetermined
See LICENSING.md section 6 (C3 / C5). Not covered by any repository licence.
```

**Tier 2 — directory-level statement**, for bulk trees where per-file sidecars
would be absurd — and is moot, since the images are not distributed here. **Do not create 23,649 sidecars.** These directories are
declared in the §4 table, which is authoritative for them, and each carries one
plain-text declaration at its root:

| Directory | Files | Declaration file |
|---|---|---|
| `www/coinlogos/logos/` | 23,649 | `www/coinlogos/DIR.license` → points at `SOURCES.md`, `report.md` and `NOTICE` §2.1 |
| `www/audio/` | 40 `.opus` + manifests | `www/audio/DIR.license` → generated output, generator is MIT |
| `www/gfx/` | 25 | `www/gfx/DIR.license` → DUAL, plus the trademark note from §4.5 |
| `www/vendor/three/addons/fonts/` | 6 | `www/vendor/three/addons/fonts/DIR.license` → the C1/C2 carve-out verbatim |
| `www/vendor/mediapipe/` | 5 + model | `www/vendor/mediapipe/LICENSE` (Apache-2.0 text) + `NOTICE` |

A `DIR.license` is plain text and names the licence, the scope it covers, and
the section of this document that explains it.

### 10.5 What must never be stamped

**Do not add a first-party SPDX header to vendored third-party files.** Not to
`www/vendor/three/build/*`, not to the 360 addons, not to
`vision_bundle.mjs`, not to `lil-gui.module.min.js` or `potpack.module.js`,
not to anything under `www/coinlogos/`. Their existing headers — where they
have them — are the upstream record, and overwriting or supplementing that
record with a DeltaVerse copyright line is exactly the commingling §7.5
identifies as a defect. The three.js builds already carry
`SPDX-License-Identifier: MIT`; leave it.

Where a vendored file has **no** header and one is genuinely needed, add the
**upstream's** identifier and copyright, never this project's — and record the
addition in `NOTICE` as a `[GAP FIXED HERE]` entry so the change is visible.

---

## 11. Auditing this repository in ten minutes

1. Read §2 for the rule and §3 for the reasoning.
2. Read the §4 table. It is exhaustive for every directory that exists.
3. Check §5 — the `vendor/` trap — against any file you are unsure about.
4. Read §6. Anything listed there is **outside** every repository licence, by
   design and with the reason given.
5. Read `NOTICE` for third-party attribution; `[GAP FIXED HERE]` marks what
   was broken as served and is repaired here, `[UNRESOLVED]` marks what is
   still open.
6. Read §8 for what the operator still owes.

If a file is not covered by §4, that is a defect in this document. Report it
rather than inferring a licence from its neighbours.
