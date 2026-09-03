"""PROJECT_ROOT — the one symbol the ingest scripts actually want from mindX's utils.config.

Upstream, `from utils.config import PROJECT_ROOT` pulls in python-dotenv and a YAML config
loader as an import side effect, for a single Path. That is the whole dependency, and cutting
it is what keeps this extract a runnable stack rather than a fork of mindX.

Override with RAGE_PROJECT_ROOT when the corpus lives outside the repo.
"""
import os
from pathlib import Path

PROJECT_ROOT = Path(os.environ.get("RAGE_PROJECT_ROOT", Path(__file__).resolve().parents[2]))

__all__ = ["PROJECT_ROOT"]
