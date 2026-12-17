import manifest from "../../../model.json";
/* Renderer defaults for the pinned Qwen pipeline.
   Used for the engine-offline view of the Models & Memory drawer and as defaults
   before `GET /api/models` has answered. Runtime figures always come from the engine. */

import type { FamilyDefaults, FamilyId, ModelFamilyStatus, ModelFileRole } from "./contract";

export interface StaticModelFile {
  role: ModelFileRole;
  relPath: string;
  bytes: number;
}

export interface StaticFamily {
  id: FamilyId;
  label: string;
  /** Label used in the titlebar. */
  shortLabel: string;
  files: StaticModelFile[];
  defaults: FamilyDefaults | null;
  samplers: string[] | null;
  schedulers: string[] | null;
}

export const CURATED_SAMPLERS = ["euler"];
export const CURATED_SCHEDULERS = ["flow_match"];

export const FAMILIES: readonly StaticFamily[] = [{
  id: "qwen_image_21",
  label: manifest.label,
  shortLabel: manifest.label,
  files: manifest.files.filter((file) => file.role !== "config") as StaticModelFile[],
  defaults: { steps: 40, cfg: 1, sampler: "euler", scheduler: "flow_match", sizeMultiple: 32, minSize: 256, maxSize: 2048 },
  samplers: CURATED_SAMPLERS,
  schedulers: CURATED_SCHEDULERS,
}];
export const FAMILY_ORDER: readonly FamilyId[] = ["qwen_image_21"];

export function staticFamily(id: FamilyId): StaticFamily {
  const f = FAMILIES.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown family ${id}`);
  return f;
}

export function familyShortLabel(id: FamilyId): string {
  return staticFamily(id).shortLabel;
}

/** Engine-offline representation: every family `cold`, files joined with the scan by relPath. */
export function offlineFamilyStatus(
  id: FamilyId,
  scanned?: Map<string, { path: string; bytes: number }>,
): ModelFamilyStatus {
  const f = staticFamily(id);
  const files = f.files.map((file) => {
    const s = scanned?.get(file.relPath);
    const sharedWith = FAMILIES.filter((o) => o.id !== id && o.files.some((of) => of.relPath === file.relPath)).map((o) => o.id);
    return {
      role: file.role,
      relPath: file.relPath,
      path: s?.path ?? "",
      bytes: s?.bytes ?? 0,
      exists: !!s && s.bytes === file.bytes,
      sharedWith,
    };
  });
  const diskBytes = files.reduce((acc, x) => acc + (x.exists ? x.bytes : 0), 0);
  return {
    id,
    label: f.label,
    state: "cold",
    vramEstimateMb: Math.ceil((diskBytes / 1048576) * 1.1),
    diskBytes,
    complete: files.every((x) => x.exists),
    lastUsedAt: null,
    files,
    defaults: f.defaults,
    samplers: f.samplers,
    schedulers: f.schedulers,
  };
}

export const ROLE_LABEL: Record<ModelFileRole, string> = {
  diffusion: "Diffusion model",
  text_encoder: "Text encoder",
  vae: "VAE",
};

/** Aspect presets (Appendix B). */
export const ASPECT_PRESETS = [
  { id: "1:1", w: 1024, h: 1024 },
  { id: "2:3", w: 832, h: 1248 },
  { id: "3:2", w: 1248, h: 832 },
  { id: "9:16", w: 768, h: 1344 },
  { id: "16:9", w: 1344, h: 768 },
] as const;
export type AspectId = (typeof ASPECT_PRESETS)[number]["id"];

export const AUTO_UNLOAD_OPTIONS = [0, 5, 10, 15, 30] as const;
