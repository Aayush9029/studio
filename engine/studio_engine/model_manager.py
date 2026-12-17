"""Load, report and release the single local Diffusers pipeline on the GPU worker."""
from __future__ import annotations

import gc
import logging
import math
import os
import stat
import threading
import time

from .errors import ApiError
from .families import FAMILIES, FAMILY_ORDER, CURATED_SAMPLERS, CURATED_SCHEDULERS, MANIFEST
from .util import MIB, iso_utc

log = logging.getLogger("studio.models")




class ModelManager:
    def __init__(self, models_dir: str, emit_status):
        self.models_dir = models_dir
        self._emit_status = emit_status  # callable() -> None, broadcasts models.status
        self._lock = threading.RLock()
        self.state: dict[str, str] = {fid: "cold" for fid in FAMILY_ORDER}
        self.last_used_iso: dict[str, str | None] = {fid: None for fid in FAMILY_ORDER}
        self.last_used_mono: dict[str, float] = {fid: 0.0 for fid in FAMILY_ORDER}
        self.file_info: dict[str, tuple[bool, int]] = {}
        self.pipeline = None
        self.samplers: list[str] = list(CURATED_SAMPLERS)
        self.schedulers: list[str] = list(CURATED_SCHEDULERS)
        self.measure_files()

    # ------------------------------------------------------------ disk / status
    def abs_path(self, rel: str) -> str:
        return os.path.join(self.models_dir, *rel.split("/"))

    def measure_files(self, family: str | None = None) -> None:
        fams = [family] if family else FAMILY_ORDER
        measured: dict[str, tuple[bool, int]] = {}
        expected = {f["relPath"]: f["bytes"] for f in MANIFEST["files"]}
        for fid in fams:
            for _, rp in FAMILIES[fid]["files"]:
                if rp in measured:
                    continue
                p = self.abs_path(rp)
                try:
                    st = os.stat(p)
                    measured[rp] = (stat.S_ISREG(st.st_mode) and st.st_size == expected[rp], int(st.st_size))
                except OSError:
                    measured[rp] = (False, 0)
        # stat outside the lock, publish under it (HTTP handlers read file_info concurrently)
        with self._lock:
            self.file_info.update(measured)

    def disk_bytes(self, fid: str) -> int:
        return sum(self.file_info.get(rp, (False, 0))[1] for _, rp in FAMILIES[fid]["files"]
                   if self.file_info.get(rp, (False, 0))[0])

    def vram_estimate_mb(self, fid: str) -> int:
        return int(math.ceil(self.disk_bytes(fid) / MIB * 1.10))

    def missing(self, fid: str) -> list[str]:
        return [rp for _, rp in FAMILIES[fid]["files"] if not self.file_info.get(rp, (False, 0))[0]]

    def family_status(self, fid: str) -> dict:
        f = FAMILIES[fid]
        files = []
        for role, rp in f["files"]:
            if role == "config":
                continue
            exists, size = self.file_info.get(rp, (False, 0))
            files.append({"role": role, "relPath": rp, "path": self.abs_path(rp),
                          "bytes": size if exists else 0, "exists": exists,
                          "sharedWith": []})
        has_lists = f["defaults"] is not None
        return {
            "id": fid,
            "label": f["label"],
            "state": self.state[fid],
            "vramEstimateMb": self.vram_estimate_mb(fid),
            "diskBytes": self.disk_bytes(fid),
            "complete": not self.missing(fid),
            "lastUsedAt": self.last_used_iso[fid],
            "files": files,
            "defaults": dict(f["defaults"]) if has_lists else None,
            "samplers": list(self.samplers) if has_lists else None,
            "schedulers": list(self.schedulers) if has_lists else None,
        }

    def status(self) -> list[dict]:
        with self._lock:
            return [self.family_status(fid) for fid in FAMILY_ORDER]

    def touch(self, fid: str) -> None:
        self.last_used_iso[fid] = iso_utc()
        self.last_used_mono[fid] = time.monotonic()

    def _set_state(self, fid: str, state: str) -> None:
        with self._lock:
            changed = self.state[fid] != state
            self.state[fid] = state
        if changed:
            self._emit_status()

    def warm_families(self) -> list[str]:
        return [fid for fid in FAMILY_ORDER if self.state[fid] == "warm"]

    def warm(self, fid: str):
        if self.pipeline is not None:
            self.touch(fid)
            return self.pipeline
        import torch
        from diffusers import QwenImage21Pipeline

        self.measure_files(fid)
        if missing := self.missing(fid):
            raise ApiError("MODEL_FILES_MISSING", "Incomplete Qwen pipeline", {"missing": missing})
        self._set_state(fid, "warming")
        try:
            from .pipelines.radeon import RadeonQwenImage21Pipeline
            arch = torch.cuda.get_device_properties(0).gcnArchName.split(":")[0]
            pipeline_type = RadeonQwenImage21Pipeline if arch == "gfx1151" else QwenImage21Pipeline
            pipe = pipeline_type.from_pretrained(
                self.abs_path(MANIFEST["directory"]), dtype=torch.bfloat16, local_files_only=True
            )
            # Keep complete BF16 weights and the reference-image KV cache in GPU memory.
            # On a busy machine the components can trade residency between pipeline stages.
            free, _ = torch.cuda.mem_get_info()
            resident = free >= self.disk_bytes(fid) + 8 * 1024**3
            if resident:
                pipe.to("cuda")
            else:
                pipe.enable_model_cpu_offload(device="cuda")
            pipe.set_progress_bar_config(disable=True)
            log.info("Qwen loaded in BF16 with %s", "GPU residency" if resident else "component offload")
            self.pipeline = pipe
            self.touch(fid)
            self._set_state(fid, "warm")
            return pipe
        except BaseException:
            self._set_state(fid, "cold")
            raise

    def unload(self, fid: str) -> bool:
        if self.pipeline is None:
            return False
        import torch
        self._set_state(fid, "unloading")
        self.pipeline = None
        gc.collect()
        torch.cuda.empty_cache()
        self._set_state(fid, "cold")
        return True

    def unload_all(self):
        return [fid for fid in FAMILY_ORDER if self.unload(fid)]
