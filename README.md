# Studio

Studio generates images locally on Windows using an AMD Radeon GPU. In **Generate**, enter a prompt for text-to-image or choose **Add reference image** for image-to-image. You can also drop an image onto the workspace or choose **Use as reference** from the library. The original and each result stay separate.

**Models & Memory** shows the Qwen weights, GPU memory, system memory and residency controls. Jobs share one pipeline and run in sequence. The engine releases its weights after the configured idle interval.

## Installed model

The full BF16 [Qwen-Image 2.1 Uncensored](https://huggingface.co/hletrd/Qwen-Image-2.1-Uncensored) release from December 4, 2026 includes the Qwen vision/text encoder, image transformer and VAE. The publisher abliterated the encoder. Studio uses the encoder internally for prompts and reference images. The model is distributed under the Qwen Research License.

The repository and revision are pinned in [model.json](model.json). Store that snapshot in the manifest's directory under `%USERPROFILE%\Models\studio`. Studio loads it offline. The native Windows backend uses Diffusers, PyTorch ROCm, BF16 and the Qwen reference-image KV cache. Weights stay resident between jobs when there is sufficient GPU memory. On the Radeon 8060S, Studio uses native convolutions for the VAE and the PyTorch math attention kernel for reference-image encoding. The diffusion steps retain accelerated attention.

To restore the pinned snapshot from PowerShell, run the following from the Studio checkout with Hugging Face Hub installed in the embedded runtime.

```powershell
$manifest = Get-Content model.json -Raw | ConvertFrom-Json
$target = Join-Path "$env:USERPROFILE\Models\studio" $manifest.directory
& .\runtime\python_embeded\python.exe -c "from huggingface_hub import snapshot_download; import sys; snapshot_download(sys.argv[1], revision=sys.argv[2], local_dir=sys.argv[3], allow_patterns=['model_index.json','processor/*','scheduler/*','text_encoder/*','transformer/*','vae/*','LICENSE','NOTICE'])" $manifest.repository $manifest.revision $target
```

## Development

The Electron application and renderer live in `app`, the image engine in `engine`, and the native image library and telemetry helper in `core`. On this installation the embedded Python runtime uses PyTorch 2.9.1+rocm7.2.1, Diffusers 0.43.0, Transformers 5.21.0 and Accelerate 1.16.0.

Build the native helper with `cargo build --release --locked` from `core`. From `app`, use `bun install --frozen-lockfile`, `bun run --bun typecheck` and `bun run --bun build`. Open the Studio desktop shortcut to start the application.
