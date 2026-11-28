"""Create the public Hugging Face model repo and upload Sauda's artifacts.

Works through the Hub API, so it does not depend on the web UI's "New model"
form. If the account itself is blocked, the API returns the same reason.

Usage (PowerShell, from the repo root):

    $env:HF_TOKEN = "hf_..."      # write token from huggingface.co/settings/tokens
    pip install -U huggingface_hub
    python scripts/upload_hf.py --repo <your-username>/sauda-qwen3.5-0.8b-rice-trade

Nothing is uploaded twice: files already on the Hub with the same size are
skipped by the Hub itself only when identical, so re-running is safe.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

try:
    from huggingface_hub import HfApi
    from huggingface_hub.utils import HfHubHTTPError
except ModuleNotFoundError:  # pragma: no cover
    sys.exit("huggingface_hub is missing. Run: pip install -U huggingface_hub")

ROOT = Path(__file__).resolve().parent.parent

FILES = [
    ("docs/huggingface-model-card.md", "README.md"),
    ("models/Qwen3.5-0.8B.Q4_K_M.gguf", "Qwen3.5-0.8B.Q4_K_M.gguf"),
    ("data/train.jsonl", "data/train.jsonl"),
    ("data/eval.jsonl", "data/eval.jsonl"),
    ("data/valid.jsonl", "data/valid.jsonl"),
    ("data/varieties.json", "data/varieties.json"),
    ("results/metrics.md", "results/metrics.md"),
    ("results/run.json", "results/run.json"),
]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", required=True, help="<user>/<repo-name> on the Hub")
    parser.add_argument("--adapter", default=str(Path.home() / "Downloads" / "sauda-adapter.zip"))
    parser.add_argument("--private", action="store_true", help="create as private (do not use for submission)")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    todo = [(ROOT / rel, dest) for rel, dest in FILES]
    adapter = Path(args.adapter)
    if adapter.is_file():
        todo.append((adapter, "sauda-adapter.zip"))
    else:
        print(f"note: adapter zip not found at {adapter}; skipping it")

    missing = [str(src) for src, _ in todo if not src.is_file()]
    if missing:
        print("missing local files:")
        for m in missing:
            print(f"  {m}")
        return 1

    if args.dry_run:
        for src, dest in todo:
            print(f"{src.relative_to(ROOT) if src.is_relative_to(ROOT) else src}  ->  {dest}  ({src.stat().st_size / 1e6:.1f} MB)")
        return 0

    token = os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN")
    if not token:
        return print_error("HF_TOKEN is not set. Create a write token at https://huggingface.co/settings/tokens")

    api = HfApi(token=token)
    try:
        who = api.whoami(token=token)
        print(f"authenticated as {who.get('name')}")
    except HfHubHTTPError as exc:
        return print_error(f"token rejected: {exc}")

    try:
        url = api.create_repo(
            repo_id=args.repo,
            repo_type="model",
            private=args.private,
            exist_ok=True,
        )
        print(f"repo ready: {url}")
    except HfHubHTTPError as exc:
        detail = getattr(exc, "response", None)
        body = detail.text[:800] if detail is not None else str(exc)
        return print_error(f"create_repo failed: {body}")

    for src, dest in todo:
        print(f"uploading {src.name} -> {dest} ({src.stat().st_size / 1e6:.1f} MB)")
        try:
            api.upload_file(path_or_fileobj=str(src), path_in_repo=dest, repo_id=args.repo, repo_type="model")
        except HfHubHTTPError as exc:
            return print_error(f"upload of {dest} failed: {exc}")

    print()
    print(f"public URL: https://huggingface.co/{args.repo}")
    print("open it in a private window while logged out to confirm it loads")
    return 0


def print_error(message: str) -> int:
    print(f"ERROR: {message}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
