# Studio image API

The desktop client connects to the loopback engine on port 48210. The shared TypeScript request, event and response types are in [contract.ts](../app/src/shared/contract.ts).

Send a JSON POST to `/api/generate/t2i` with `model` set to `qwen_image_21`, a prompt, width, height and seed. Use -1 for a random seed. Width and height must be multiples of 32 between 256 and 2048. An optional `imagePath` or `imageBase64` selects reference-image generation. File uploads use `/api/upload`. Both modes return a job ID and save separate PNGs with metadata under the images library.

The WebSocket at `/ws` delivers job status, sampling previews, completed outputs and telemetry. The HTTP API also supports health, output listings, cancellation, settings, model warm-up, unload and engine shutdown. The engine accepts one generation job at a time. The desktop queues additional requests.
