# Sources

What this collection pulled, under what license, and what it deliberately
did not mirror. Source research and licensing analysis come from
`/home/hacker/cmcfree/coinlogos.md`; this file records what was actually
executed on 2026-08-15.

## Rehosted (images stored locally in `logos/`)

| Source | License | Files | Unique bytes | Keyed by |
|---|---|---|---|---|
| [trustwallet/assets](https://github.com/trustwallet/assets) | MIT (scripts/docs) | 12,189 | 304.0 MB | chain + checksummed address |
| [0xa3k5/web3icons](https://github.com/0xa3k5/web3icons) | CC0-1.0 (core) | 3,612 | 5.3 MB | ticker, mapped to contract where possible |
| [cosmos/chain-registry](https://github.com/cosmos/chain-registry) | open (raw GitHub) | 2,052 | 40.6 MB | chain + denom |
| [MetaMask/contract-metadata](https://github.com/MetaMask/contract-metadata) | open (frozen repo) | 1,634 | 55.5 MB | CAIP-19 |
| [spothq/cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons) | CC0 | 404 | 0.6 MB | ticker only |
| [ethereum-lists/chains](https://github.com/ethereum-lists/chains) | open | (URLs only) | — | chain id |

**Trademark caveat:** every one of these repos is openly licensed, but the
individual logos remain the trademarks of the projects they represent.
An open repo license is permission to redistribute the file, not
permission to imply endorsement. Check before using a mark commercially.

## Referenced but NOT mirrored

| Source | Why | Refs in manifest |
|---|---|---|
| CoinGecko | ToS prohibits mirroring; attribution required. Hot-link only. | 27,977 |
| CoinMarketCap | "Cache for performance, not redistribution." Branding rules apply. | 0 (no API key on this machine) |

These appear in each record's `remote_urls` tagged `"rehostable": false`.
`resolve.py`'s `rehostable_only=True` filters them out for any caller
that intends to cache or redistribute what it receives. Nothing from
either provider was downloaded.

CoinMarketCap contributed nothing because there is no `CMC_API_KEY` on
this machine. With a key, its logo URLs follow
`https://s2.coinmarketcap.com/static/img/coins/64x64/<CMC_ID>.png` — still
hot-link only.

## Attribution

Anything displaying this data should carry "Data provided by CoinGecko"
with a link where CoinGecko-derived metadata is shown. The cross-map that
gives 27,977 of these assets their identity came from CoinGecko's free
`/coins/list?include_platform=true`.

## Not implemented

`polkadot-js/apps` (Apache-2.0 chain/token logos) and the Uniswap
token-lists ecosystem were registered in the build but never ran. Solana
coverage beyond Trust Wallet (Jupiter API), Cardano
(`tokens.cardano.org`, base64-encoded logos) and Algorand (Pera) are also
absent — see `report.md` for why and what it would take.
