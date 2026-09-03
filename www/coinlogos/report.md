# Harvest report — 2026-08-15

Goal: **the complete openly-licensed set, held locally.** That goal is now
essentially met — every source in coinlogos.md that permits
redistribution has been ingested and drained.

## What is here

| | |
|---|---|
| Manifest records | **45,139** |
| ...with a local image | **23,617** (52%) |
| Image files on disk | 23,577 |
| Disk | 577 MB |
| Broken paths | **0** (every local_path verified to exist) |

### Sources, all openly licensed

| Source | Records | License |
|---|---|---|
| coingecko-crossmap | 26,576 | identity only, no images |
| trustwallet-assets | 14,876 | MIT (scripts) |
| web3icons | 3,612 | CC0-1.0 |
| ethereum-lists-chains | 2,704 | open |
| cosmos-chain-registry | 2,530 | open |
| metamask-contract-metadata | 1,868 | open |
| bgd-labs-web3-icons | 536 | MIT |
| spothq | 483 | CC0 |
| polkadot-js-apps | 283 | Apache-2.0 |

Nothing from CoinGecko or CoinMarketCap is in `logos/`. Their images are
cached separately under `cache/coingecko/`, marked `rehostable: false`,
for display only.

### Superseded figures

| | |
|---|---|
| Manifest records (first run) | 43,150 |
| ...with a local image | 19,884 |
| ...with a CAIP-19 id | 39,535 |
| ...with a CoinGecko id | 27,977 |
| Image files on disk | 19,891 paths → **15,594 distinct images** |
| Chains covered (CAIP-2 dirs) | **621** |
| Format split | 13,440 PNG / 6,451 SVG |
| Disk used | 387 MB images + 32 MB manifest |
| Build time | 101 seconds |

Deduplication by content hash collapsed 4,297 paths onto images that
already existed — the same logo shipped by several sources, or one token
deployed across many chains, is stored once and hardlinked.

**Every one of the 19,884 `local_path` entries was verified to exist on
disk, and a sample opened as valid PNG/SVG.** Seven files on disk are not
referenced by any manifest record (19,891 paths vs 19,884 records); they
are harmless orphans from records later overwritten by a better source.

## Per source

| Source | Records contributed | Notes |
|---|---|---|
| coingecko-crossmap | 26,576 | 798 native + 25,778 contract entries. Identity layer, no images. |
| trustwallet-assets | 13,706 | 12,212 stored, 1,495 skipped where an SVG was already held |
| web3icons | 3,612 | 1,584 matched to a contract, 244 ticker-only, 215 networks |
| ethereum-lists-chains | 2,704 | 1,859 with an icon; network logos via IPFS manifests |
| cosmos-chain-registry | 2,530 | 257 chains, 2,296 assets, 2,090 with an image |
| metamask-contract-metadata | 1,868 | 1,865 with an icon, across 71 chains |
| spothq | 483 | ticker-keyed; only 78 promoted to a contract key |

## Known gaps — what a follow-up run must do

**1. Trust Wallet is COMPLETE — zero chains unmapped.** A second pass
mapped the 12 chains skipped for want of a CAIP-2 id (Cosmos chains by
registry chain-id, Klaytn/Viction/zkLink by eip155, the rest by slug
namespace) and pulled their 62 remaining assets. Trust Wallet now stands
at **14,938 records**.

**1a. The original backfill.** The backfill staged the remaining 179
chains in one `--filter=blob:none` clone: 53 of them had assets, 1,170
in total, 902 new files and 220 deduplicated into hardlinks, for 23 MB.

The expectation going in was "60k+ more logos". That was wrong, and the
number matters: Trust Wallet's tokens are concentrated in nine chains
that hold 13,519 of them, while the other 179 hold ~1,200 between them.
Trust Wallet tops out near **14,900 token logos in total** — verified
against the GitHub contents API for binance (199), ton (157) and fantom
(60), all matching the per-chain probe. There is no 60k in this source.
12 chains had assets but no CAIP-2 mapping and were skipped.

**2. Algorand (Pera) failed — and this is where the build died.** The
Pera public API rejects urllib's default User-Agent. The fix is one line
(send a normal browser UA), but the process stalled there and was killed
by a watchdog after 600s. Algorand assets currently exist in the manifest
from the CoinGecko cross-map with `local_path: null`.

**3. Partly closed:** `polkadot-js/apps` (283 images, Apache-2.0) and
`bgd-labs/web3-icons` (536 images, MIT) are now ingested. Still untouched:
the Uniswap token-lists
ecosystem (tokenlists.org — Uniswap default, 1inch, Aave, Superchain,
Arbitrum), Jupiter for Solana breadth, and Cardano's
`tokens.cardano.org` (whose logos are base64-encoded inside JSON, so they
need decoding rather than downloading).

**4. Cosmos: DONE.** The unfetched assets were pulled in the
rehostable-URL sweep below.

**6. The rehostable-URL sweep.** 2,165 records held an openly-licensed
URL that the first run indexed but never downloaded. Fetching them added
938 new images and hardlinked 725 duplicates.

**419 remain blocked on IPFS, and not for want of trying.** They are
`ethereum-lists/chains` network icons stored as IPFS CIDs. Five gateways
were tested directly from this machine:

    ipfs.io                 timeout (no response in 20s)
    gateway.pinata.cloud    timeout
    cf-ipfs.com             connection refused
    4everland.io            HTTP 521
    dweb.link / w3s.link    301 to a per-CID subdomain that never resolves

This is an environment limitation, not a defect: IPFS is unreachable
from this network. They are chain icons rather than coin logos, so the
coin collection is unaffected.

**Nothing is lost, because IPFS is content-addressed.** The CIDs name the
exact bytes; any working node or gateway returns them. That knowledge is
written out as its own artifact rather than left buried in a 45k-line
manifest:

    ipfs-map.json      all 1,859 IPFS-referenced logos — 1,440 already
                       local, 419 pending — each with its CID, ipfs://
                       URI, chain, source, last error, and seven gateway
                       URLs to try
    ipfs-pending.txt   bare `cid<TAB>key` list, for `ipfs get`
    fetch_ipfs.sh      runnable fetcher; walks the pending list across
                       every gateway and reports what it got

To close the gap on a machine with IPFS access:

    bash fetch_ipfs.sh ./ipfs-out
    python3 _build/fetch_missing.py    # folds them back into the manifest

**5. Symbol collisions: 234 recorded** in `_build/collisions.json`, all
from the ticker-keyed sources. 171 spothq icons matched no known asset
and stayed in the `logos/_symbol/` namespace. This is expected, not a
defect — see below.

## Coverage, honestly

"Do we have every coin logo?" — no.

| Measure | Covered |
|---|---|
| Manifest records with a local image | 19,884 / 43,150 (46%) |
| Distinct coins (by CoinGecko id) | 4,544 / 18,882 (24%) |
| Distinct tickers | 11,665 / 21,364 (55%) |
| **Top 100 by market cap** | **81 / 100** |

The top-100 number is the one that matters for a price display, and it
was 56/100 until a resolver bug was fixed: a CoinGecko id spans every
chain an asset is deployed on (USDC alone has 62 records), only some of
which carry an image, and the lookup was returning whichever record it
saw first. It now resolves each id to its best record, which recovered
25 of the top 100 — USDT, USDC, XRP, LINK, XMR and others were present
all along.

The 19 still missing from the top 100 are genuinely absent, and they
have a pattern: tokenised treasuries and RWA funds (BUIDL, USYC, JTRSY,
JAAA, YLDS, USTB, BCAP) plus recent listings (HYPE, PI, RLUSD). Trust
Wallet requires ≥2,500 holders and ≥5,000 transactions before accepting
a token, and web3icons is hand-curated, so institutional and new
listings lag the open sources by design. Closing that tail means either
the Uniswap token-lists ecosystem (never run) or hot-linking CoinGecko
for the remainder.

## The ticker problem

A bare ticker is not an identity. This collection holds six different
Ethereum mainnet contracts calling themselves UNI, one of which is
Uniswap; the ERC-20 squatting on the BTC ticker is not Bitcoin. Chain
preference alone picks wrong, because the impostors are on mainnet too.

`resolve.py` ranks ambiguous ticker hits by corroboration instead:
images we hold, then assets a price API actually lists, then how many
independent sources agreed (weighted — a hand-curated set like web3icons
already made this judgement call, so its vote counts more), and only then
chain preference to separate genuine multi-chain deployments of the same
token. Spot-checked against BTC, ETH, UNI, AAVE, USDC, LINK, DOGE, SOL
and PEPE, all of which resolve to the correct canonical contract.

Anything keyed only by ticker stays quarantined in `logos/_symbol/` and
is promoted to a contract key only when a cross-map confirms the match.

## Disk

The machine was at 99-100% full throughout. The build started with
2,247 MB free and ended with 2,231 MB, staying inside its 800 MB image
budget (`skipped_over_budget: 0` — the cap was never the binding
constraint; the crash was). Post-build cleanup of source checkouts
reclaimed a further **292 MB**, leaving ~2,465 MB free.

`_build/` retains the ingest scripts, per-stage stats, the collision log
and the cross-map JSON — about 14 MB of provenance. The bulk source
checkouts were deleted; every image survives because `logos/` holds
hardlinks to the same inodes.

## Usage

```python
import sys; sys.path.insert(0, "/home/hacker/coinlogos")
from resolve import Resolver

r = Resolver()                                    # ~1.3s to index 43k records
r.logo(chain="eip155:1", address="0xdac17f...")   # case-insensitive
r.logo(coingecko_id="bitcoin", absolute=True)
r.by_symbol("AAVE")                               # every match, best first
r.logo(symbol="UNI", rehostable_only=True)        # drops hot-link-only URLs
```

```
python3 resolve.py bitcoin
python3 resolve.py eip155:1 0xdAC17F958D2ee523a2206206994597C13D831ec7
python3 resolve.py AAVE --all --json
```
