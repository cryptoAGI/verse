# Working examples

Three live surfaces that demonstrate what this repository contains. Each was fetched and had
its sub-resources checked on **2026-09-02** — these are verified, not asserted. If one of them
is down when you read this, that is a fact about the host, not a claim this document withdraws.

The reader stack is the through-line: a page that speaks a document aloud and lights the words
as it goes. `voices.html` is the instrument, `docsreader.html` is the reader, and mindX's
`/doc/*` renderer is the same idea serving a different corpus.

---

## 1. The example reader — `mindx.pythai.net/doc/MANIFESTO`

<https://mindx.pythai.net/doc/MANIFESTO> — **200**, 100,629 bytes of real content.

The rendered-document surface: schema.org `TechArticle` metadata, generated table of contents,
the reader controls.

> **Link this path, not a sibling.** `MANIFESTO` is one of only **two** documents in mindX's
> `_PUBLIC_DOCS`. Every other `/doc/*` path sits behind a tier gate at `participant` level and
> answers **two different things**: a human (`Accept: text/html`) gets **200 + a portal** with a
> short preview and OG tags, while a machine gets **403 JSON**. Both behaviours are deliberate —
> the docs are a sign-up funnel, not an open library. A link to any other doc will look broken
> to an unauthenticated reader even though the server is behaving correctly.

## 2. The instrument — `deltaverse.pythai.net/voices`

<https://deltaverse.pythai.net/voices> — **200**. Source in this repo: **`www/voices.html`**
(16,649 bytes, byte-identical to what the live host serves).

All **16** sub-resources resolve. The engine modules it loads:

| module | role |
|---|---|
| `engine/ngn/voices.js` | the voice rack itself |
| `engine/ngn/doc-audio.js` | audio synthesis and playback |
| `engine/ngn/doc-reader.js` | the read-along cursor |
| `engine/ngn/audio_rack.js` | the mixer |

They are requested with a cache-busting stamp (`?v=d775f1f2`), and both the bare and stamped
forms return 200. That stamp matters: a returning browser that keeps a cached engine module
sees a newly added method as `undefined`, and the page then reports a failure that does not
exist. Publishing without re-stamping is the bug this prevents.

## 3. The reader — `deltaverse.pythai.net/docsreader`

<https://deltaverse.pythai.net/docsreader> — **200**. Source in this repo:
**`www/docsreader.html`** (17,327 bytes, byte-identical to live). Companion surface:
`www/docsplayer.html`.

Every real sub-resource returns 200. One result deserves explanation, because it looks like a
failure and is not:

```
GET  /docsplayer/render   → 405 Method Not Allowed,  allow: POST
POST /docsplayer/render   → 422  {"detail":[{"type":"missing","loc":["body","blocks"],
                                             "msg":"Field required"}]}
```

`/docsplayer/render` is **POST-only**. The 405 is the endpoint correctly refusing a GET, and
the 422 is well-formed input validation on a real POST. A link checker that only issues GETs
will report this as broken; it is healthy. Check the method before filing the bug.

---

## Known issue, not ours to fix here

`docsreader.html` links to `https://github.com/Professor-Codephreak/docsreader`. That
repository **exists but is private**, so an unauthenticated visitor receives a 404 and the link
behaves as dead on a public page. Either publish the repo or retarget the link. The standard
being applied is mindX's own `editor.agent` `_audit_links` bar: *a link is a promise about its
destination*, and a promise a logged-out reader cannot follow is not kept.

---

## Verifying these yourself

```bash
# status + content type
curl -sS -o /dev/null -w '%{http_code} %{content_type} %{size_download}\n' -L <url>

# the POST-only endpoint, checked with the right method
curl -sS -X POST -H 'Content-Type: application/json' -d '{"blocks":[]}' \
  https://deltaverse.pythai.net/docsplayer/render
```

Re-run after any publish. The mirror in `www/` is a snapshot; `sync-from-live.sh` refreshes it,
and the substrate rule applies — **re-fetch live, edit that, deploy, then copy back** — because
the repository copy drifts behind the live host, not the other way round.
