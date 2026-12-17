/* Studio shared contract — apiVersion 2. Do not edit without changing docs/API_CONTRACT.md. */

export const API_VERSION = 2 as const;
export const ENGINE_HTTP = "http://127.0.0.1:48210";
export const ENGINE_WS = "ws://127.0.0.1:48210/ws";
export const SEED_MAX = 4294967295;
export const PREVIEW_MAGIC = 0x50524556; // "PREV" read as big-endian uint32
export const PREVIEW_HEADER_BYTES = 16;

/* ───────── Enumerations ───────── */

export type FamilyId = "qwen_image_21";
export type ModelState = "cold" | "warming" | "warm" | "unloading";
export type ImageModel = FamilyId;
export type OutputKind = "image" | "edit";
export type JobMode = "t2i" | "img2img";
export type AutoUnloadMinutes = 0 | 5 | 10 | 15 | 30;
export type ModelFileRole = "diffusion" | "text_encoder" | "vae";
export type JobPhase =
  | "enhancing" | "loading" | "encoding" | "sampling"
  | "decoding" | "processing" | "saving" | "saved";
export type ImageStageId = "prepare" | "sample" | "decode" | "matte";
export type StageId = ImageStageId;

export type ErrorCode =
  | "BAD_REQUEST" | "INVALID_DIMENSIONS" | "UNKNOWN_FAMILY" | "MODEL_FILES_MISSING"
  | "BUSY" | "NOT_FOUND" | "IMAGE_DECODE_FAILED" | "IMAGE_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE" | "FORBIDDEN_ORIGIN" | "OUT_OF_MEMORY"
  | "SHUTTING_DOWN" | "INTERNAL"
  // client / Electron side
  | "ENGINE_UNREACHABLE" | "CORE_FAILED" | "DELETE_FAILED" | "INVALID_PATH"
  | "EXPORT_FAILED";

export interface StudioError { code: ErrorCode; message: string; details?: Record<string, unknown>; }
export interface ErrorResponse { error: StudioError; }

/* ───────── Engine: health, models, settings, telemetry ───────── */

export interface Health {
  status: "ok" | "starting" | "shutting_down";
  apiVersion: typeof API_VERSION;
  engineVersion: string;
  pid: number;
  device: string;
  vramTotalMb: number; vramUsedMb: number; vramFreeMb: number;
  ramTotalMb: number; ramUsedMb: number;
  modelsDir: string;
  outputsDir: string;
  activeJobId: string | null;
}

export interface ModelFile {
  role: ModelFileRole;
  relPath: string;        // forward slashes, relative to modelsDir
  path: string;           // absolute
  bytes: number;          // 0 when missing
  exists: boolean;
  sharedWith: FamilyId[];
}

export interface FamilyDefaults {
  steps: number; cfg: number; sampler: string; scheduler: string;
  sizeMultiple: 16 | 32; minSize: number; maxSize: number;
}

export interface ModelFamilyStatus {
  id: FamilyId;
  label: string;
  state: ModelState;
  vramEstimateMb: number;
  diskBytes: number;
  complete: boolean;
  lastUsedAt: string | null;
  files: ModelFile[];
  defaults: FamilyDefaults | null;
  samplers: string[] | null;
  schedulers: string[] | null;
}

export interface WarmupRequest { family: FamilyId; }
export interface WarmupResponse { family: FamilyId; state: ModelState; }
export interface UnloadRequest { family: FamilyId | "all"; }
export interface UnloadResponse { unloaded: FamilyId[]; vramFreeMb: number; }

export interface EngineSettings { autoUnloadMinutes: AutoUnloadMinutes; }

export interface Telemetry {
  ts: number;
  source: "engine" | "core";
  vramTotalMb: number; vramUsedMb: number; vramFreeMb: number;
  ramTotalMb: number; ramUsedMb: number;
  cpuUtilPct?: number | null;
}
export interface EngineTelemetry extends Telemetry {
  source: "engine";
  vramProcessMb: number;
  ramProcessMb: number;
  gpuUtilPct: number | null;
  activeJobId: string | null;
}

/* ───────── Engine: requests ───────── */


export interface UploadJsonRequest { imageBase64: string; filename?: string; }
export interface UploadResponse { id: string; path: string; width: number; height: number; }

export interface T2IRequest {
  prompt: string;
  negativePrompt?: string;
  model: ImageModel;
  width: number;
  height: number;
  seed: number;             // -1 = random
  steps?: number;
  cfg?: number;
  sampler?: string;
  scheduler?: string;
  batchSize?: number;       // 1..4
  imagePath?: string;
  imageBase64?: string;
}

export interface JobAccepted { jobId: string; }
export interface CancelRequest { jobId?: string; }
export interface CancelResponse { cancelled: boolean; jobId: string | null; }
export interface OutputsResponse { items: OutputItem[]; total: number; }

/* ───────── Outputs and sidecar ───────── */

export interface SidecarParams {
  prompt: string;
  negativePrompt: string;
  enhanced: boolean;
  enhancedPrompt: string | null;
  seed: number;
  steps: number | null;
  cfg: number | null;
  sampler: string | null;
  scheduler: string | null;
  denoise: number | null;
  resolution: number | null;
  batchIndex: number;
  batchSize: number;
}

export interface StudioSidecar {
  schemaVersion: 1;
  id: string;
  jobId: string;
  kind: OutputKind;
  mode: JobMode;
  createdAt: string;
  elapsedMs: number;
  file: string;
  mime: "image/png" | "model/gltf-binary";
  bytes: number;
  width: number | null;
  height: number | null;
  hasAlpha: boolean;
  model: { family: string; label: string; files: string[] };
  params: SidecarParams;
  inputs: { sourceId: string | null; imagePath: string | null; referencePaths: string[] };
  mesh: null;
  stages: [];
  preview: string | null;
  favorite: boolean;
  app: { name: "Studio"; engineVersion: string; apiVersion: 1 | typeof API_VERSION };
}

export interface OutputItem extends StudioSidecar {
  path: string;
  dir: string;
  sidecarPath: string;
  previewPath: string | null;
  thumbPath: string | null;
  assetDir: string | null;
}

/* ───────── Engine: WebSocket events ───────── */

interface EventBase { ts: number; seq: number; }

export interface StageInfo {
  index: number;
  id: StageId;
  label: string;
  steps: number | null;
  preview: boolean;
}

export interface JobStartedEvent extends EventBase {
  type: "job.started";
  jobId: string;
  kind: OutputKind;
  mode: JobMode;
  model: FamilyId;
  seed: number;
  batchSize: number;
  width: number | null;
  height: number | null;
  stages: StageInfo[];
  stageIndex: number;
  stageLabel: string;
  replayed: boolean;
}

export interface JobProgressEvent extends EventBase {
  type: "job.progress";
  jobId: string;
  stageIndex: number;
  stageId: StageId;
  stageLabel: string;
  phase: JobPhase;
  step: number;
  totalSteps: number;
  batchIndex: number;
  batchSize: number;
  stageProgress: number;
  progress: number;
  elapsedMs: number;
  etaMs: number | null;
  enhancedPrompt?: string;
  output?: OutputItem;
}

export interface JobCompletedEvent extends EventBase {
  type: "job.completed";
  jobId: string;
  kind: OutputKind;
  mode: JobMode;
  outputs: OutputItem[];
  elapsedMs: number;
}

export interface JobErrorEvent extends EventBase {
  type: "job.error";
  jobId: string;
  stageIndex: number | null;
  error: StudioError;
  outputs: OutputItem[];
}

export interface JobCancelledEvent extends EventBase {
  type: "job.cancelled";
  jobId: string;
  stageIndex: number | null;
  elapsedMs: number;
  outputs: OutputItem[];
}

export interface ModelsStatusEvent extends EventBase { type: "models.status"; models: ModelFamilyStatus[]; }
export type TelemetryEvent = EventBase & EngineTelemetry & { type: "telemetry" };

export type EngineEvent =
  | JobStartedEvent | JobProgressEvent
  | JobCompletedEvent | JobErrorEvent | JobCancelledEvent
  | ModelsStatusEvent | TelemetryEvent;

export interface PreviewFrame { step: number; totalSteps: number; stageIndex: number; jpeg: Blob; }

/* ───────── studio-core ───────── */

export interface CoreEnvelope<T> {
  ok: boolean;
  command: "scan-models" | "library-scan" | "delete" | "telemetry";
  version: string;
  elapsedMs: number;
  data?: T;
  error?: { code: string; message: string; path?: string };
}

export interface SafetensorsHeader {
  headerBytes: number;
  tensorCount: number;
  parameterCount: number;
  dtypes: Record<string, number>;
  primaryDtype: string;
  metadata: Record<string, string>;
  metadataTruncated: boolean;
}

export interface ScannedModelFile {
  relPath: string;
  path: string;
  category: string;
  name: string;
  ext: string;
  bytes: number;
  modifiedAt: string;
  header: SafetensorsHeader | null;
  headerError: string | null;
}

export interface ModelScan { dir: string; fileCount: number; totalBytes: number; files: ScannedModelFile[]; }

export interface LibraryScanOptions { kind?: "all" | OutputKind; limit?: number; offset?: number; since?: string; }
export interface LibraryScanResult {
  dir: string;
  total: number;
  items: OutputItem[];
  thumbs: { generated: number; upToDate: number; failed: { id: string; message: string }[] };
  invalid: { sidecarPath: string; code: string; message: string }[];
  orphans: string[];
}

export interface LibraryDeleteResult {
  deleted: { id: string; sidecarPath: string; trashed: string[] }[];
  failed: { sidecarPath: string; code: string; message: string }[];
  recycleBin: boolean;
}

export interface CoreTelemetry extends Telemetry {
  source: "core";
  ramFreeMb: number;
  cpuUtilPct: number | null;
  gpu: {
    name: string;
    dedicatedTotalMb: number | null; dedicatedUsedMb: number | null;
    sharedTotalMb: number | null; sharedUsedMb: number | null;
    utilPct: number | null;
  };
  processes: {
    pid: number; alive: boolean; name: string | null;
    rssMb: number | null; privateMb: number | null;
    gpuDedicatedMb: number | null; gpuSharedMb: number | null;
  }[];
}

/* ───────── Electron ───────── */

export type ThemeName = "zen-light" | "zen-dark";
export type WorkspaceId = "generate" | "library";

export interface StudioPaths {
  root: string; modelsDir: string; outputsDir: string; logsDir: string;
  userDataDir: string; coreExe: string;
}

export interface AppInfo {
  name: "Studio";
  version: string;
  apiVersion: typeof API_VERSION;
  platform: "win32";
  isDev: boolean;
  material: "mica" | "none";
  systemTheme: ThemeName;
  paths: StudioPaths;
  engine: { httpUrl: string; wsUrl: string };
}

export interface WindowState { maximized: boolean; focused: boolean; fullscreen: boolean; }

export interface EngineProcessStatus {
  state: "stopped" | "starting" | "ready" | "stopping" | "crashed";
  pid: number | null;
  managed: boolean;            // false when Studio adopted an already-running daemon
  startedAt: string | null;
  exitCode: number | null;
  lastError: string | null;
}

export interface LibraryChange { reason: "deleted" | "favorite"; ids: string[]; }

export interface AppSettings {
  theme: ThemeName | "system";
  sidebarCollapsed: boolean;
  lastWorkspace: WorkspaceId;
  windowBounds: { x: number; y: number; width: number; height: number; maximized: boolean } | null;
  /** Opaque per-workspace UI state owned by the renderer (prompts, pills, viewport prefs). */
  workspaceState: Record<string, unknown>;
}

export type Unsubscribe = () => void;

export interface StudioApi {
  app: { getInfo(): Promise<AppInfo> };
  window: {
    minimize(): Promise<void>;
    toggleMaximize(): Promise<void>;
    close(): Promise<void>;
    getState(): Promise<WindowState>;
    setTheme(theme: ThemeName): Promise<void>;
    onState(cb: (s: WindowState) => void): Unsubscribe;
  };
  engine: {
    getStatus(): Promise<EngineProcessStatus>;
    start(): Promise<EngineProcessStatus>;
    restart(): Promise<EngineProcessStatus>;
    stop(): Promise<EngineProcessStatus>;
    onStatus(cb: (s: EngineProcessStatus) => void): Unsubscribe;
  };
  core: {
    scanModels(): Promise<ModelScan>;
    telemetry(): Promise<CoreTelemetry>;
  };
  library: {
    scan(opts?: LibraryScanOptions): Promise<LibraryScanResult>;
    delete(sidecarPaths: string[]): Promise<LibraryDeleteResult>;
    setFavorite(sidecarPath: string, favorite: boolean): Promise<OutputItem>;
    onChanged(cb: (c: LibraryChange) => void): Unsubscribe;
  };
  files: {
    toUrl(absPath: string): string;
    pathForFile(file: File): string;
    reveal(path: string): Promise<void>;
    openImages(opts?: { multiple?: boolean }): Promise<string[]>;
    saveCopy(path: string, suggestedName?: string): Promise<string | null>;
  };
  clipboard: {
    writeImage(path: string): Promise<void>;
    writeText(text: string): Promise<void>;
    readImage(): Promise<string | null>;
  };
  settings: {
    get(): Promise<AppSettings>;
    set(patch: Partial<AppSettings>): Promise<AppSettings>;
    onChanged(cb: (s: AppSettings) => void): Unsubscribe;
  };
}

declare global {
  interface Window { studio: StudioApi; }
}
