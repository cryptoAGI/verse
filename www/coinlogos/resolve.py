"""Logo lookup over manifest.ndjson. Standard library only.

    from resolve import Resolver
    r = Resolver()

    r.logo(chain="eip155:1", address="0xdAC17F958D2ee523a2206206994597C13D831ec7")
    r.logo(coingecko_id="bitcoin")
    r.logo(symbol="AAVE")                 # ambiguous -> see r.by_symbol()
    r.record(chain="eip155:56", address="0xbcba…")

Every lookup returns a *local* path when this collection actually holds
the image, and falls back to a remote URL otherwise. Remote URLs carry a
`rehostable` flag straight from the manifest: CoinGecko and CoinMarketCap
images are hot-link-only, and `logo(..., rehostable_only=True)` filters
them out for callers that intend to cache or redistribute what they get.

CLI:
    python3 resolve.py bitcoin
    python3 resolve.py eip155:1 0xdAC17F958D2ee523a2206206994597C13D831ec7
    python3 resolve.py AAVE --all --json
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
MANIFEST = os.path.join(ROOT, "manifest.ndjson")


# How much a source's vote is worth when disambiguating a ticker. The
# hand-curated symbol-keyed sets already made this exact judgement call —
# when web3icons ships one "UNI" icon, that is the UNI everyone means —
# so their vote outweighs a bulk contract dump.
SOURCE_WEIGHT = {
    "web3icons": 3,
    "spothq": 3,
    "metamask-contract-metadata": 2,
    "cosmos-chain-registry": 2,
    "ethereum-lists-chains": 2,
    "trustwallet-assets": 1,
    "coingecko-crossmap": 1,
}


def _rank(rec):
    """Ordering for ambiguous symbol hits.

    A bare ticker is not an identity: this collection holds six different
    mainnet contracts calling themselves UNI, one of which is Uniswap and
    the rest of which are not. Chain preference alone picks wrong — the
    impostors are on mainnet too.

    Corroboration is the signal that works. Real Bitcoin appears in four
    sources and carries coingecko_id=bitcoin; the ERC-20 squatting on the
    BTC ticker appears in one and carries none. So: images we hold first,
    then assets a price API actually lists, then the count of independent
    sources that agreed (weighted by how curated each one is), and only
    then chain preference as a tiebreak between genuine deployments of
    the same token.
    """
    caip2 = rec.get("caip2") or ""
    has_image = 0 if rec.get("local_path") else 1
    listed = 0 if rec.get("coingecko_id") else 1
    weight = sum(SOURCE_WEIGHT.get(s, 1) for s in rec.get("sources") or [])

    if caip2 == "eip155:1":
        chain = 0.0
    elif caip2.startswith("bip122:"):        # native L1 coins (BTC, LTC, …)
        chain = 0.5
    elif caip2.startswith("eip155:"):
        try:
            chain = 1.0 + int(caip2.split(":")[1]) / 1e12
        except ValueError:
            chain = 2.0
    else:
        chain = 3.0
    return (has_image, listed, -weight, chain)


class Resolver:
    """Streams the manifest once and keeps four indexes in memory.

    ~43k records is a second of parsing and well under 100 MB resident.
    Build it once per process, not per lookup.
    """

    def __init__(self, manifest=MANIFEST, root=None):
        self.root = root or os.path.dirname(os.path.abspath(manifest))
        self.records = []
        self._by_caip19 = {}
        self._by_contract = {}      # (caip2, address.lower()) -> idx
        self._by_coingecko = {}
        self._by_symbol = {}        # SYMBOL -> [idx, ...]  (may collide)
        self._load(manifest)

    def _load(self, manifest):
        with open(manifest) as fh:
            for i, line in enumerate(fh):
                line = line.strip()
                if not line:
                    continue
                r = json.loads(line)
                self.records.append(r)
                if r.get("caip19"):
                    self._by_caip19.setdefault(r["caip19"], i)
                caip2, addr = r.get("caip2"), r.get("address")
                if caip2 and addr:
                    self._by_contract.setdefault((caip2, str(addr).lower()), i)
                if r.get("coingecko_id"):
                    self._by_coingecko.setdefault(r["coingecko_id"], []).append(i)
                if r.get("symbol"):
                    self._by_symbol.setdefault(r["symbol"].upper(), []).append(i)

        # A coingecko id spans every chain the asset is deployed on — USDC
        # alone has 62 records — and only some of those carry an image.
        # Keeping the first one seen means asking for USDC and being told
        # we have no logo while the mainnet record holds one, so resolve
        # each id to its best record instead of its first.
        for cid, idxs in self._by_coingecko.items():
            self._by_coingecko[cid] = min(idxs, key=lambda i: _rank(self.records[i]))

    # -- lookups ---------------------------------------------------------
    def by_caip19(self, caip19):
        i = self._by_caip19.get(caip19)
        return self.records[i] if i is not None else None

    def by_contract(self, chain, address):
        """Case-insensitive: EIP-55 checksumming is not required from callers."""
        i = self._by_contract.get((chain, str(address).lower()))
        return self.records[i] if i is not None else None

    def by_coingecko(self, coingecko_id):
        i = self._by_coingecko.get(coingecko_id)
        return self.records[i] if i is not None else None

    def by_symbol(self, symbol):
        """Every match, best-first. Symbols are not unique — 15 things are AAVE.

        Records that carry a contract address sort ahead of bare
        symbol-namespace entries, and records with a local image ahead of
        ones without, so `[0]` is a defensible default rather than a
        coin flip. Callers that care should read the whole list.
        """
        idxs = self._by_symbol.get(str(symbol).upper(), [])
        out = [self.records[i] for i in idxs]
        out.sort(key=_rank)
        return out

    def record(self, chain=None, address=None, symbol=None, coingecko_id=None,
               caip19=None):
        """First hit across whichever identifiers were supplied."""
        if caip19:
            hit = self.by_caip19(caip19)
            if hit:
                return hit
        if chain and address:
            hit = self.by_contract(chain, address)
            if hit:
                return hit
        if coingecko_id:
            hit = self.by_coingecko(coingecko_id)
            if hit:
                return hit
        if symbol:
            hits = self.by_symbol(symbol)
            if hits:
                return hits[0]
        return None

    # -- resolution ------------------------------------------------------
    def logo(self, chain=None, address=None, symbol=None, coingecko_id=None,
             caip19=None, prefer="local", rehostable_only=False, absolute=False):
        """Best available logo reference, or None.

        prefer="local"  local file if held, else a remote URL
        prefer="remote" a remote URL if known, else the local file

        rehostable_only drops CoinGecko/CoinMarketCap URLs, which their
        terms allow you to hot-link but not to mirror.
        """
        rec = self.record(chain, address, symbol, coingecko_id, caip19)
        if rec is None:
            return None
        local = self.local_path(rec, absolute=absolute)
        remote = self.remote_url(rec, rehostable_only=rehostable_only)
        return (local or remote) if prefer == "local" else (remote or local)

    def local_path(self, rec, absolute=False):
        p = rec.get("local_path")
        if not p:
            return None
        return os.path.join(self.root, p) if absolute else p

    @staticmethod
    def remote_url(rec, rehostable_only=False):
        for u in rec.get("remote_urls") or []:
            if rehostable_only and not u.get("rehostable"):
                continue
            return u.get("url")
        return None

    # -- misc ------------------------------------------------------------
    def stats(self):
        local = sum(1 for r in self.records if r.get("local_path"))
        return {
            "records": len(self.records),
            "with_local_image": local,
            "contracts_indexed": len(self._by_contract),
            "coingecko_ids": len(self._by_coingecko),
            "distinct_symbols": len(self._by_symbol),
        }


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    flags = {a for a in argv if a.startswith("--")}
    if not args:
        print(__doc__.strip())
        return 2

    r = Resolver()
    if len(args) >= 2:
        hits = [r.by_contract(args[0], args[1])]
    else:
        q = args[0]
        hits = ([r.by_caip19(q)] if "/" in q else None) or \
               ([r.by_coingecko(q)] if r.by_coingecko(q) else None) or \
               r.by_symbol(q)
    hits = [h for h in hits if h]
    if not hits:
        print("no match", file=sys.stderr)
        return 1
    if "--all" not in flags:
        hits = hits[:1]

    if "--json" in flags:
        print(json.dumps(hits if "--all" in flags else hits[0], indent=2))
    else:
        for h in hits:
            print(f"{h.get('symbol') or '?':<12} {h.get('name') or '':<28} "
                  f"{h.get('local_path') or Resolver.remote_url(h) or '(none)'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
