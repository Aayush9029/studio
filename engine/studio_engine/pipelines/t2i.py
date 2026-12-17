"""Prompt-only and reference-image generation on the same Qwen pipeline."""
import math

from ..families import FAMILIES, files_of
from ..outputs import make_inputs, make_params


def run_t2i(job, req: dict) -> None:
    import numpy as np
    import torch
    from .preview import preview_jpeg

    engine = job.engine
    family = req["model"]
    steps, batch = req["steps"], req["batchSize"]
    job.progress(0, "loading", stage_progress=0.1, progress=0.01)
    pipe = engine.models.warm(family)
    for i in range(batch):
        seed = (job.seed + i) % (2**32)
        job.progress(0, "encoding", batch_index=i, stage_progress=0.5, progress=i / batch)

        def on_step(_pipe, index, timestep, tensors):
            fraction = (index + 1) / steps
            job.check_cancel()
            if index in (0, steps - 1) and not torch.isfinite(tensors["latents"]).all().item():
                raise RuntimeError("Qwen sampling produced non-finite values on the GPU")
            ev = job.build_progress(1, "sampling", step=index + 1, total_steps=steps, batch_index=i,
                                    stage_progress=fraction, progress=(i + 0.9 * fraction) / batch)
            frame = None
            if engine.hub.client_count and (index % 2 == 0 or index + 1 == steps):
                jpeg = preview_jpeg(tensors["latents"], req["width"], req["height"])
                frame = engine.hub.preview_frame(index + 1, steps, 1, jpeg)
            engine.emit_job_preview(job, job.preview_token, ev, frame)
            if index + 1 == steps:
                job.progress(2, "decoding", batch_index=i, progress=(i + 0.92) / batch)
            return tensors

        result = pipe(prompt=req["prompt"], image=req["image"], width=req["width"], height=req["height"],
                     output_resolution=round(math.sqrt(req["width"] * req["height"])),
                     true_cfg_scale=req["cfg"], negative_prompt=req["negativePrompt"] if req["cfg"] > 1 else None,
                     num_inference_steps=steps, generator=torch.Generator(device="cuda").manual_seed(seed),
                     callback_on_step_end=on_step, callback_on_step_end_tensor_inputs=["latents"], output_type="np")
        if not np.isfinite(result.images).all():
            raise RuntimeError("Qwen decoded non-finite image values on the GPU")
        image = pipe.image_processor.numpy_to_pil(result.images)[0]
        job.check_cancel()
        params = make_params(prompt=req["prompt"], negativePrompt=req["negativePrompt"], seed=seed,
                             steps=steps, cfg=req["cfg"], sampler=req["sampler"], scheduler=req["scheduler"],
                             batchIndex=i, batchSize=batch)
        item = engine.outputs.save_image(image, kind="image", mode=job.mode, job_id=job.id, family=family,
                                         label=FAMILIES[family]["label"], model_files=files_of(family),
                                         params=params, inputs=make_inputs(image_path=req["imagePath"]),
                                         elapsed_ms=job.elapsed_ms())
        job.outputs.append(item)
        job.progress(2, "saved", batch_index=i, stage_progress=1, progress=(i + 1) / batch, output=item)
        engine.models.touch(family)
