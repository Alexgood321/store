#!/usr/bin/env python3
"""Offline integration of independent catalog and explicitly versioned releases."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("store_catalog_publisher",ROOT/"scripts/publish_catalog_release.py")
publisher=importlib.util.module_from_spec(spec)
assert spec and spec.loader
spec.loader.exec_module(publisher)

OLD="a"*40
NEW="b"*40
LOADER="c"*40
NEXT_LOADER="d"*40
STAMP="2026-12-07T12:00:00Z"
sample={"results":[{"title":"Мои","results":[{"name":"My Store","version":"3.7.15"},
        {"name":"SURS Pro","version":"4.0.47","link":"old"}]}],
        "meta":{"tracked":{"My Store":{"repo":"Alexgood321/store","path":"my_store_runtime.js","sha":OLD,"version":"3.7.15","published_at":STAMP},
        "SURS Pro":{"sha":"1"*40,"version":"4.0.47"}},
        "history":{"My Store":[{"sha":OLD,"version":"3.7.15","published_at":STAMP}]},
        "registered":{},"last_checked_at":STAMP,
        "loader":{"path":"my_store_loader.js","sha":LOADER,"version":"1.2.0","history":[]}}}
def runtime(v):
    return "(function () {\n  var CONFIG = {\n    version: '"+v+"',\n  };\n})();\n"

with tempfile.TemporaryDirectory() as tmp:
    publisher.ROOT=Path(tmp)
    (publisher.ROOT/publisher.RUNTIME).write_text(runtime("3.7.15"),encoding="utf-8")
    publisher.write_json(publisher.SEED,sample)
    publisher.write_json(publisher.CATALOG,sample)
    publisher.write_json(publisher.MANIFEST,{"runtime":{"path":publisher.RUNTIME,"version":"3.7.15","sha":OLD},
        "loader":{"path":publisher.LOADER,"version":"1.2.0","sha":LOADER}})
    state={"runtime_sha":OLD,"loader_sha":LOADER,"syncs":0,"commits":[],"pushed":0,"checks":[]}
    def git(*args,**kwargs):
        if args[:2]==("rev-parse","--is-shallow-repository"):return SimpleNamespace(stdout="false\n",returncode=0)
        if args[:3]==("log","-1","--format=%H"):return SimpleNamespace(stdout=state["loader_sha"]+"\n",returncode=0)
        if args[0]=="show":return SimpleNamespace(stdout=runtime("3.7.15"),returncode=0)
        return SimpleNamespace(stdout="",returncode=0)
    def sync():
        state["syncs"]+=1
        catalog=publisher.read_json(publisher.CATALOG)
        previous=copy.deepcopy(catalog["meta"])
        catalog["meta"]["tracked"]["SURS Pro"].update({"version":"4.0.48","sha":"2"*40})
        catalog["results"][0]["results"][1]["version"]="4.0.48"
        publisher.set_catalog_revision(catalog,previous)
        publisher.write_json(publisher.CATALOG,catalog)
    def commit(message,*paths):
        state["commits"].append((message,paths))
        return True
    def push():
        state["pushed"]+=1
        return True
    def loader():
        version="1.3.0" if state["loader_sha"]==NEXT_LOADER else "1.2.0"
        return {"path":publisher.LOADER,"sha":state["loader_sha"],"version":version,"history":[]}
    publisher.git=git
    publisher.last_runtime_commit=lambda:(state["runtime_sha"],STAMP)
    publisher.python_sync=sync
    publisher.stage_and_commit=commit
    publisher.push=push
    publisher.purge_catalog=lambda:None
    publisher.loader_release=loader
    publisher.immutable_artifact=lambda sha,path:state["checks"].append((sha,path))
    before_runtime=(publisher.ROOT/publisher.RUNTIME).read_bytes()
    before_manifest=publisher.read_json(publisher.MANIFEST)
    assert publisher.publish_once()
    assert publisher.read_json(publisher.CATALOG)["meta"]["tracked"]["SURS Pro"]["version"]=="4.0.48"
    assert (publisher.ROOT/publisher.RUNTIME).read_bytes()==before_runtime
    assert publisher.read_json(publisher.MANIFEST)==before_manifest
    assert all(publisher.RUNTIME not in paths for _,paths in state["commits"])
    assert state["pushed"]==1
    # A loader-only change updates metadata without manufacturing a runtime version.
    state["loader_sha"]=NEXT_LOADER
    assert publisher.publish_once()
    assert publisher.read_json(publisher.MANIFEST)["runtime"]==before_manifest["runtime"]
    assert publisher.read_json(publisher.MANIFEST)["loader"]["version"]=="1.3.0"
    assert (publisher.ROOT/publisher.RUNTIME).read_bytes()==before_runtime
    # Explicitly versioned runtime changes are finalized and pinned.
    state["runtime_sha"]=NEW
    (publisher.ROOT/publisher.RUNTIME).write_text(runtime("3.8.0"),encoding="utf-8")
    assert publisher.publish_once()
    m=publisher.read_json(publisher.MANIFEST)
    assert m["runtime"]["sha"]==NEW and m["runtime"]["version"]=="3.8.0"
    assert (NEW,publisher.RUNTIME) in state["checks"]
    catalog=publisher.read_json(publisher.CATALOG)
    assert catalog["meta"]["tracked"]["My Store"]["sha"]==NEW
    assert catalog["meta"]["history"]["My Store"][-1]["sha"]==NEW
    assert publisher.read_json(publisher.SEED)["results"][0]["results"][0]["version"]=="3.8.0"
    revision=catalog["meta"]["catalog_revision"]
    content_id=catalog["meta"]["catalog_content_id"]
    publisher.pin_runtime(NEW,STAMP,"3.8.0")
    assert publisher.read_json(publisher.CATALOG)["meta"]["catalog_revision"]==revision
    assert publisher.read_json(publisher.CATALOG)["meta"]["catalog_content_id"]==content_id
    assert len(publisher.read_json(publisher.CATALOG)["meta"]["history"]["My Store"])==2

print("PASS independent catalog publication, loader-only update, explicit runtime release and idempotent pin")
