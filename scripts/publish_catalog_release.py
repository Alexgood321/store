#!/usr/bin/env python3
"""Publish verified My Store catalog changes with an automatic runtime version bump.

The runtime and its pinned commit SHA cannot be committed together: a commit
cannot reference its own SHA. Publication therefore uses two commits:
1. updated runtime and seed version; 2. pinned manifest and live catalog.
A retry after interrupted step 1 finalizes the pending runtime before doing
anything else. Scheduled heartbeat-only syncs never bump the runtime.
"""
from __future__ import annotations

import copy
import hashlib
import datetime as dt
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = "my_store_runtime.js"
SEED = "catalog_seed.json"
CATALOG = "live_catalog.json"
MANIFEST = "my_store_release.json"
VERSION_RE = re.compile(r"(?m)^(    version: ')(\d+)\.(\d+)\.(\d+)(',\s*)$")


def git(*args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", *args], cwd=ROOT, text=True, capture_output=True, check=check
    )


def python_sync() -> None:
    proc = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "sync_catalog.py")],
        cwd=ROOT, text=True, check=True
    )


def read_json(name: str) -> dict:
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def write_json(name: str, data: dict) -> None:
    (ROOT / name).write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def runtime_version(text: str) -> str:
    matched = VERSION_RE.search(text)
    if not matched or len(VERSION_RE.findall(text)) != 1:
        raise ValueError("Expected exactly one My Store CONFIG.version declaration")
    return ".".join(matched.group(i) for i in (2, 3, 4))


def next_version(version: str) -> str:
    major, minor, patch = (int(part) for part in version.split("."))
    return f"{major}.{minor}.{patch + 1}"


def without_self(catalog: dict) -> dict:
    """Compare actual catalog/plugin changes; ignore self-pins and heartbeat."""
    copy_data = copy.deepcopy(catalog)
    for group in copy_data.get("results", []):
        group["results"] = [
            p for p in group.get("results", []) if p.get("name") != "My Store"
        ]
    meta = copy_data.get("meta", {})
    for key in ("tracked", "history", "registered"):
        if isinstance(meta.get(key), dict):
            meta[key].pop("My Store", None)
    for key in ("last_checked_at", "auto_update_installed", "catalog_revision"):
        meta.pop(key, None)
    return {
        "results": copy_data.get("results", []),
        "tracked": meta.get("tracked", {}),
        "history": meta.get("history", {}),
        "registered": meta.get("registered", {}),
    }


def catalog_at_last_release() -> dict:
    """Compare against the catalog published with the last runtime pin.

    A recovery writer may have already updated live_catalog.json directly.
    Comparing only before/after sync would miss that material change forever.
    Use the last manifest commit, ignoring heartbeat and self-pin fields.
    """
    sha = git("log", "-1", "--format=%H", "--", MANIFEST).stdout.strip()
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Cannot establish last published release baseline")
    return json.loads(git("show", sha + ":" + CATALOG).stdout)


def catalog_material_changed(before: dict, after: dict, published: dict) -> bool:
    return (without_self(before) != without_self(after) or
            without_self(published) != without_self(after))


def changed_sources_since_runtime(runtime_sha: str) -> bool:
    result = git("diff", "--name-only", runtime_sha, "HEAD", "--",
                 SEED, "sync_sources.json")
    return bool(result.stdout.strip())


def bump_runtime_and_seed() -> str:
    path = ROOT / RUNTIME
    original = path.read_text(encoding="utf-8")
    old = runtime_version(original)
    new = next_version(old)
    major, minor, patch = new.split(".")
    replacement = rf"\g<1>{major}.{minor}.{patch}\g<5>"
    updated, count = VERSION_RE.subn(replacement, original)
    if count != 1 or runtime_version(updated) != new:
        raise ValueError("My Store runtime version bump failed validation")
    seed = read_json(SEED)
    matches = [
        card for group in seed["results"]
        for card in group.get("results", [])
        if card.get("name") == "My Store"
    ]
    if len(matches) != 1:
        raise ValueError("Expected exactly one My Store seed card")
    matches[0]["version"] = new
    path.write_text(updated, encoding="utf-8")
    write_json(SEED, seed)
    return new


def last_runtime_commit() -> tuple[str, str]:
    sha = git("log", "-1", "--format=%H", "--", RUNTIME).stdout.strip()
    date = git("log", "-1", "--format=%cI", "--", RUNTIME).stdout.strip()
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Cannot establish last runtime commit")
    timestamp = dt.datetime.fromisoformat(date).astimezone(dt.timezone.utc)
    return sha, timestamp.strftime("%Y-%m-%dT%H:%M:%SZ")


def set_catalog_revision(catalog: dict, previous_meta: dict) -> None:
    """Assign a content revision, independently of source heartbeat timestamps."""
    meta = catalog["meta"]
    material = {"results": catalog.get("results", []),
                "tracked": meta.get("tracked", {}),
                "registered": meta.get("registered", {}),
                "history": meta.get("history", {}),
                "loader": meta.get("loader", {})}
    digest = hashlib.sha256(json.dumps(material, sort_keys=True,
                            ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()
    revision = previous_meta.get("catalog_revision", 0)
    if type(revision) is not int or revision < 0:
        revision = 0
    if digest != previous_meta.get("catalog_content_id") or revision == 0:
        revision += 1
    meta["catalog_revision"] = revision
    meta["catalog_content_id"] = digest


def pin_runtime(sha: str, published_at: str, version: str) -> None:
    manifest = read_json(MANIFEST)
    if manifest["runtime"]["path"] != RUNTIME:
        raise ValueError("Unexpected release manifest target")
    manifest["runtime"]["sha"] = sha
    manifest["runtime"]["version"] = version
    write_json(MANIFEST, manifest)

    catalog = read_json(CATALOG)
    meta = catalog["meta"]
    previous_meta = copy.deepcopy(meta)
    previous = meta["tracked"]["My Store"]
    previous.update({
        "sha": sha, "version": version, "published_at": published_at
    })
    for group in catalog["results"]:
        for card in group.get("results", []):
            if card.get("name") == "My Store":
                card["version"] = version
    history = meta["history"].get("My Store", [])
    by_sha = {}
    for entry in history + [{"sha": sha, "version": version,
                            "published_at": published_at}]:
        if re.fullmatch(r"[a-f0-9]{40}", str(entry.get("sha", ""))):
            # Reinsert to keep the current release at the history tail
            # even if an interrupted prior run appended a false SHA.
            by_sha.pop(entry["sha"], None)
            by_sha[entry["sha"]] = entry
    meta["history"]["My Store"] = list(by_sha.values())[-100:]
    set_catalog_revision(catalog, previous_meta)
    write_json(CATALOG, catalog)


def stage_and_commit(message: str, *paths: str) -> bool:
    git("add", "--", *paths)
    if git("diff", "--cached", "--quiet", check=False).returncode == 0:
        return False
    git("commit", "-m", message)
    return True


def push() -> bool:
    p = git("push", "origin", "HEAD:main", check=False)
    if p.returncode:
        print("Push failed (will retry): " + p.stderr.strip(), file=sys.stderr)
        return False
    return True


def purge_catalog() -> None:
    import urllib.request
    for path in ("live_catalog.json", "my_store_loader.js", "my_store_release.json"):
        url = "https://purge.jsdelivr.net/gh/Alexgood321/store@main/" + path
        try:
            urllib.request.urlopen(url, timeout=15).close()
        except Exception as exc:
            print("WARNING: jsDelivr purge failed for", path, ":", exc)


def publish_once() -> bool:
    git("fetch", "origin", "main")
    # actions/checkout defaults to a single-commit shallow history. In that
    # state "git log -- my_store_runtime.js" may falsely report HEAD as the
    # runtime commit even when only live_catalog.json changed.
    if git("rev-parse", "--is-shallow-repository").stdout.strip() == "true":
        git("fetch", "--unshallow", "origin", "main")
    git("reset", "--hard", "origin/main")
    current_runtime = runtime_version((ROOT / RUNTIME).read_text(encoding="utf-8"))
    current_manifest = read_json(MANIFEST)["runtime"]
    latest_sha, latest_date = last_runtime_commit()
    pending = (current_manifest.get("sha") != latest_sha or
               current_manifest.get("version") != current_runtime)

    # A previous attempt pushed the runtime but not the manifest/catalog.
    # Finalize it, never create another runtime version in this state.
    if pending:
        python_sync()
        pin_runtime(latest_sha, latest_date, current_runtime)
        stage_and_commit("release(store): finalize My Store " + current_runtime,
                         CATALOG, MANIFEST)
        if not push():
            return False
        purge_catalog()
        print("Finalized pending My Store", current_runtime, latest_sha)
        return True

    before = read_json(CATALOG)
    published = catalog_at_last_release()
    python_sync()
    after = read_json(CATALOG)
    material = (catalog_material_changed(before, after, published) or
                changed_sources_since_runtime(latest_sha))
    if not material:
        if stage_and_commit("chore(catalog): refresh verified revisions", CATALOG):
            if not push():
                return False
            purge_catalog()
            print("Catalog heartbeat synchronized without runtime bump")
        else:
            print("No changes to catalog or runtime")
        return True

    new = bump_runtime_and_seed()
    stage_and_commit("release(store): bump My Store to " + new, RUNTIME, SEED)
    if not push():
        return False

    # This commit is the immutable runtime release. It is now safe to point the
    # manifest and catalog at it; no self-referential Git SHA is necessary.
    latest_sha, latest_date = last_runtime_commit()
    python_sync()
    pin_runtime(latest_sha, latest_date, new)
    stage_and_commit("release(store): pin My Store " + new + " and sync catalog",
                     CATALOG, MANIFEST)
    if not push():
        return False
    purge_catalog()
    print("Published My Store", new, "runtime", latest_sha)
    return True


def main() -> int:
    if not (ROOT / ".git").exists():
        raise RuntimeError("Run from an authenticated My Store git checkout")
    git("config", "user.name", "github-actions[bot]")
    git("config", "user.email",
        "41898282+github-actions[bot]@users.noreply.github.com")
    for attempt in range(1, 6):
        print(f"Catalog release attempt {attempt}/5", flush=True)
        if publish_once():
            return 0
        time.sleep(3)
    print("ERROR: catalog release failed after retries", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
