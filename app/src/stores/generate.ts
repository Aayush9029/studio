import { create } from "zustand";
import type { ImageModel, OutputItem } from "../shared/contract";
export interface ReferenceImage {
  path?: string | null;
  blob?: Blob | null;
  url: string;
  name: string;
}
import { staticFamily, type AspectId } from "../shared/families";

export interface GeneratePersisted {
  prompt: string;
  negative: string;
  negativeOpen: boolean;
  model: ImageModel;
  width: number;
  height: number;
  aspect: AspectId | "custom";
  ratioLocked: boolean;
  seed: number;
  seedLocked: boolean;
  steps: number;
  cfg: number;
  sampler: string;
  scheduler: string;
  batch: number;
}

interface GenerateState extends GeneratePersisted {
  /** Item shown on the stage. */
  current: OutputItem | null;
  /** Images of the last batch, in order (for the batch dots). */
  batchItems: OutputItem[];
  reference: ReferenceImage | null;

  patch(p: Partial<GeneratePersisted>): void;
  setModel(m: ImageModel, defaults?: { steps: number; cfg: number; sampler: string; scheduler: string }): void;
  setSize(w: number, h: number, aspect: AspectId | "custom"): void;
  show(item: OutputItem | null): void;
  setBatch(items: OutputItem[]): void;
  addBatchItem(item: OutputItem): void;
  setReference(d: ReferenceImage | null): void;
  hydrate(p: Partial<GeneratePersisted>): void;
}

export function sizeMultiple(model: ImageModel): 16 | 32 {
  return staticFamily(model).defaults!.sizeMultiple;
}

export function snapSize(v: number, multiple: number): number {
  const n = Number.isFinite(v) ? v : 1024;
  return Math.min(2048, Math.max(256, Math.round(n / multiple) * multiple));
}

const defaults = staticFamily("qwen_image_21").defaults!;

export const GENERATE_DEFAULTS: GeneratePersisted = {
  prompt: "",
  negative: "",
  negativeOpen: false,
  model: "qwen_image_21",
  width: 1024,
  height: 1024,
  aspect: "1:1",
  ratioLocked: false,
  seed: 3829104412,
  seedLocked: false,
  steps: defaults.steps,
  cfg: defaults.cfg,
  sampler: defaults.sampler,
  scheduler: defaults.scheduler,
  batch: 1,
};

export const PERSISTED_GENERATE_KEYS = Object.keys(GENERATE_DEFAULTS) as (keyof GeneratePersisted)[];

export const useGenerateStore = create<GenerateState>()((set) => ({
  ...GENERATE_DEFAULTS,
  current: null,
  batchItems: [],
  reference: null,

  patch: (p) => set(p),
  setModel: (m, d) =>
    set((s) => {
      const f = staticFamily(m).defaults!;
      const def = d ?? f;
      const mult = sizeMultiple(m);
      return {
        model: m,
        steps: def.steps,
        cfg: def.cfg,
        sampler: def.sampler,
        scheduler: def.scheduler,
        width: snapSize(s.width, mult),
        height: snapSize(s.height, mult),
      };
    }),
  setSize: (w, h, aspect) => set({ width: w, height: h, aspect }),
  show: (item) => set({ current: item }),
  setBatch: (items) => set({ batchItems: items }),
  addBatchItem: (item) =>
    set((s) => (s.batchItems.some((i) => i.id === item.id) ? s : { batchItems: [...s.batchItems, item] })),
  setReference: (d) =>
    set((s) => {
      if (s.reference?.url && s.reference.url.startsWith("blob:") && s.reference.url !== d?.url) {
        URL.revokeObjectURL(s.reference.url);
      }
      return { reference: d };
    }),
  hydrate: (p) =>
    set(() => {
      const out: Partial<GeneratePersisted> = {};
      for (const k of PERSISTED_GENERATE_KEYS) {
        if (k in p && typeof p[k] === typeof GENERATE_DEFAULTS[k]) (out as Record<string, unknown>)[k] = p[k];
      }
      // Settings saved for a model this build no longer has: back to the default model and its sampling.
      if (out.model !== GENERATE_DEFAULTS.model) {
        const { model, steps, cfg, sampler, scheduler } = GENERATE_DEFAULTS;
        Object.assign(out, { model, steps, cfg, sampler, scheduler });
        const mult = sizeMultiple(model);
        if (out.width !== undefined) out.width = snapSize(out.width, mult);
        if (out.height !== undefined) out.height = snapSize(out.height, mult);
      }
      return out;
    }),
}));

export function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}
