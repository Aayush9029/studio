"""The local, revision-pinned Qwen pipeline shared with the desktop client."""
import json
from pathlib import Path

MANIFEST = json.loads((Path(__file__).resolve().parents[2] / "model.json").read_text("utf-8"))
MODEL_ID = MANIFEST["id"]
FAMILY_ORDER = (MODEL_ID,)
CURATED_SAMPLERS = ["euler"]
CURATED_SCHEDULERS = ["flow_match"]
FAMILIES = {MODEL_ID: {
    "label": MANIFEST["label"],
    "files": [(f["role"], f["relPath"]) for f in MANIFEST["files"]],
    "defaults": {"steps": 40, "cfg": 1.0, "sampler": "euler", "scheduler": "flow_match",
                 "sizeMultiple": 32, "minSize": 256, "maxSize": 2048},
}}


def files_of(family_id):
    return [path for _, path in FAMILIES[family_id]["files"]]
