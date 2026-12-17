"""Configure the native Windows ROCm runtime before importing PyTorch."""
import os

ROCM_ENV = {
    "TORCH_ROCM_AOTRITON_ENABLE_EXPERIMENTAL": "1",
    "OCL_SET_SVM_SIZE": "4194304",
    "MIMALLOC_PURGE_DELAY": "0",
    "HF_HUB_DISABLE_TELEMETRY": "1",
    "DO_NOT_TRACK": "1",
}

def set_environment() -> None:
    for k, v in ROCM_ENV.items():
        os.environ[k] = v
