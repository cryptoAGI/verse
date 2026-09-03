DeltaVerse — the audio store
===========================

What lives here
  /audio/<document>/<voice>/manifest.json   the parts, their durations and the blocks they cover
  /audio/<document>/<voice>/part-NN.opus    the rendered audio, immutable once written

Why it exists
  A LISTEN that re-synthesises the same document on every press spends the same work twice. Rendered
  parts are kept so a second LISTEN starts instantly, can be seeked, and can be downloaded. The browser
  caches them again in IndexedDB (engine/ngn/doc-audio.js), so a returning reader fetches nothing.

How it is made
  scripts/render-listen.mjs on the DeltaVerse repo, rendering with espeak-ng and encoding with
  opusenc (24 kbps mono). A DeltaVerse voice is a RATIO from neural, so the same derivation maps onto
  the server engine: rate x0.94 becomes espeak -s 161 where neural is -s 172.

Policy
  Cap 2 GB. Parts are immutable and content-addressed by the document + voice + prosody, so a
  re-render writes a new directory rather than mutating a served file. Nothing here is user data:
  it is the site reading its own pages.
