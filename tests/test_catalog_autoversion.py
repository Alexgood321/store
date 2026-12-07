#!/usr/bin/env python3
"""Offline invariants for automatic My Store catalog/runtime releases."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "store_catalog_publisher", ROOT / "scripts" / "publish_catalog_release.py"
)
publisher = importlib.util.module_from_spec(spec)
assert spec and spec.loader
spec.loader.exec_module(publisher)

sample = {
    "results": [
        {"title": "Мои", "results": [
            {"name": "My Store", "version": "3.6.10"},
            {"name": "SURS Pro", "version": "4.0.16", "link": "url-old"}
        ]},
        {"title": "Системные и ТВ", "results": []}
    ],
    "meta": {
        "tracked": {
            "My Store": {"repo": "Alexgood321/store", "path": "my_store_runtime.js",
                         "sha": "0"*40, "version": "3.6.10"},
            "SURS Pro": {"sha": "1"*40, "version": "4.0.16"}
        },
        "history": {"My Store": [{"sha": "0"*40, "version": "3.6.10"}]},
        "registered": {},
        "last_checked_at": "2026-11-29T11:00:00Z"
    }
}

# A newer self-pin or scheduled heartbeat is NOT a catalog content change.
self_only = copy.deepcopy(sample)
self_only["meta"]["tracked"]["My Store"].update(
    {"sha": "2"*40, "version": "3.6.11"}
)
self_only["meta"]["last_checked_at"] = "2026-11-29T11:30:00Z"
assert publisher.without_self(sample) == publisher.without_self(self_only)

# Changes to external plugin links/cards must trigger a runtime bump.
new_plugin = copy.deepcopy(sample)
new_plugin["results"][1]["results"].append(
    {"name": "LGBT Unblock", "link": "https://milording.github.io/lampa/lgbt.js"}
)
assert publisher.without_self(sample) != publisher.without_self(new_plugin)
new_release = copy.deepcopy(sample)
new_release["meta"]["tracked"]["SURS Pro"].update(
    {"sha": "3"*40, "version": "4.0.17"}
)
assert publisher.without_self(sample) != publisher.without_self(new_release)
# A fallback writer may have already changed the catalog before sync runs.
assert publisher.catalog_material_changed(new_release, new_release, sample)
assert publisher.catalog_material_changed(sample, new_release, sample)
assert not publisher.catalog_material_changed(self_only, self_only, sample)
assert not publisher.catalog_material_changed(new_release, new_release, new_release)

assert publisher.next_version("3.6.10") == "3.6.11"
assert publisher.next_version("3.6.99") == "3.6.100"

with tempfile.TemporaryDirectory() as tmp:
    publisher.ROOT = Path(tmp)
    (publisher.ROOT / publisher.RUNTIME).write_text(
        "(function () {\n  var CONFIG = {\n"
        "    version: '3.6.10',\n"
        "  };\n})();\n", encoding="utf-8"
    )
    publisher.write_json(publisher.SEED, sample)
    publisher.write_json(publisher.CATALOG, sample)
    publisher.write_json(publisher.MANIFEST,
                         {"runtime": {"path": "my_store_runtime.js",
                                      "version": "3.6.10", "sha": "0"*40}})
    version = publisher.bump_runtime_and_seed()
    assert version == "3.6.11"
    assert publisher.runtime_version(
        (publisher.ROOT / publisher.RUNTIME).read_text(encoding="utf-8")
    ) == version
    actual_seed = publisher.read_json(publisher.SEED)
    assert actual_seed["results"][0]["results"][0]["version"] == version
    sha = "a"*40
    publisher.pin_runtime(sha, "2026-11-29T12:00:00Z", version)
    manifest = publisher.read_json(publisher.MANIFEST)
    assert manifest["runtime"]["sha"] == sha
    assert manifest["runtime"]["version"] == version
    catalog = publisher.read_json(publisher.CATALOG)
    assert catalog["meta"]["tracked"]["My Store"]["sha"] == sha
    assert catalog["meta"]["tracked"]["My Store"]["version"] == version
    assert catalog["meta"]["history"]["My Store"][-1]["sha"] == sha
    assert catalog["results"][0]["results"][0]["version"] == version
    revision = catalog["meta"]["catalog_revision"]
    content_id = catalog["meta"]["catalog_content_id"]
    # Re-finalizing after a retry must not duplicate an identical SHA.
    publisher.pin_runtime(sha, "2026-11-29T12:00:00Z", version)
    assert publisher.read_json(publisher.CATALOG)["meta"]["catalog_revision"] == revision
    assert publisher.read_json(publisher.CATALOG)["meta"]["catalog_content_id"] == content_id
    assert len(publisher.read_json(publisher.CATALOG)
               ["meta"]["history"]["My Store"]) == 2
    # A mistaken same-version pin from a shallow checkout must be moved
    # behind the true current runtime commit when it is corrected.
    stale = publisher.read_json(publisher.CATALOG)
    stale["meta"]["history"]["My Store"].append({
        "sha": "b"*40, "version": version,
        "published_at": "2026-11-29T12:01:00Z"
    })
    publisher.write_json(publisher.CATALOG, stale)
    publisher.pin_runtime(sha, "2026-11-29T12:00:00Z", version)
    assert publisher.read_json(publisher.CATALOG)[
        "meta"]["history"]["My Store"][-1]["sha"] == sha

print("PASS catalog auto-version: source deltas, heartbeat, semver, seed, pinned SHA and retries")
