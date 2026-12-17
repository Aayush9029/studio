"""Reference conditioning for Qwen on the Radeon 8060S."""
from contextlib import nullcontext

from diffusers import QwenImage21Pipeline
from torch.nn.attention import SDPBackend, sdpa_kernel


class RadeonQwenImage21Pipeline(QwenImage21Pipeline):
    def encode_prompt(self, prompt, image=None, *args, **kwargs):
        # ROCm 7.2 fused attention produces NaNs for the vision-conditioned encoder on
        # gfx1151. Restrict the math kernel to this one pass. The denoiser keeps SDPA
        # and its reference KV cache across all sampling steps.
        attention = sdpa_kernel(SDPBackend.MATH) if image is not None else nullcontext()
        with attention:
            return super().encode_prompt(prompt, image, *args, **kwargs)
