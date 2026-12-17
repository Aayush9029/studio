/* Cross-workspace actions shared by Generate, the filmstrip, Library and the Inspector. */

import type { OutputItem } from "../shared/contract";
import { useGenerateStore, sizeMultiple, snapSize } from "../stores/generate";
import { useLibraryStore } from "../stores/library";
import { say, useUiStore } from "../stores/ui";
import { whisperError } from "./errors";
import { toStudioError } from "./engine/http";
import { basename } from "./format";
import { imagePathOf, outputUrl } from "./images";
import { studio, toUrl } from "./studio";

export function showInGenerate(item: OutputItem): void {
  const g = useGenerateStore.getState();
  g.show(item);
  if (!g.batchItems.some((b) => b.id === item.id)) g.setBatch([]);
  useUiStore.getState().setWorkspace("generate");
}

export function useAsReference(item: OutputItem): void {
  const generate = useGenerateStore.getState();
  if (item.width && item.height) {
    const mult = sizeMultiple(generate.model);
    generate.setSize(snapSize(item.width, mult), snapSize(item.height, mult), "custom");
  }
  generate.setReference({ path: item.path, url: toUrl(item.path), name: basename(item.path) });
  useUiStore.getState().setWorkspace("generate");
}

export const openHome = showInGenerate;

export function reusePromptAndSeed(item: OutputItem): void {
  const p = item.params;
  const ui = useUiStore.getState();
  const g = useGenerateStore.getState();
  const model = "qwen_image_21" as const;
  const mult = sizeMultiple(model);
  const path = item.mode === "img2img" ? item.inputs.imagePath : null;
  g.setReference(path ? { path, url: toUrl(path), name: basename(path) } : null);
  g.patch({
    prompt: p.prompt,
    negative: p.negativePrompt,
    negativeOpen: !!p.negativePrompt,
    model,
    width: snapSize(item.width ?? g.width, mult),
    height: snapSize(item.height ?? g.height, mult),
    aspect: "custom",
    seed: p.seed,
    seedLocked: true,
    steps: item.model.family === model ? p.steps ?? g.steps : g.steps,
    cfg: item.model.family === model ? p.cfg ?? g.cfg : g.cfg,
    sampler: "euler",
    scheduler: "flow_match",
  });
  ui.setWorkspace("generate");
}

export async function deleteItems(items: OutputItem[]): Promise<boolean> {
  if (!items.length) return false;
  try {
    const res = await studio.library.delete(items.map((i) => i.sidecarPath));
    const ids = res.deleted.map((d) => d.id);
    useLibraryStore.getState().remove(ids);
    const g = useGenerateStore.getState();
    if (g.current && ids.includes(g.current.id)) {
      const rest = g.batchItems.filter((b) => !ids.includes(b.id));
      g.setBatch(rest);
      g.show(rest[0] ?? null);
    }
    if (res.failed.length && !ids.length) {
      say("Something went wrong.", { tone: "error" });
      return false;
    }
    say("Moved to Recycle Bin");
    return true;
  } catch (e) {
    whisperError(toStudioError(e));
    return false;
  }
}

export async function copyImage(item: OutputItem): Promise<void> {
  const p = imagePathOf(item);
  if (!p) return;
  try {
    await studio.clipboard.writeImage(p);
    say("Copied");
  } catch (e) {
    whisperError(toStudioError(e));
  }
}

export async function saveCopy(item: OutputItem): Promise<void> {
  try {
    const dest = await studio.files.saveCopy(item.path, item.file);
    if (dest) say(`Saved ${basename(dest)}`);
  } catch (e) {
    whisperError(toStudioError(e));
  }
}

export async function reveal(item: OutputItem): Promise<void> {
  try {
    await studio.files.reveal(item.path);
  } catch (e) {
    whisperError(toStudioError(e));
  }
}

export async function copySeed(seed: number): Promise<void> {
  try {
    await studio.clipboard.writeText(String(seed));
  } catch {
    await navigator.clipboard?.writeText(String(seed)).catch(() => {});
  }
  say("Seed copied");
}

export async function copyText(text: string, message = "Copied"): Promise<void> {
  try {
    await studio.clipboard.writeText(text);
  } catch {
    await navigator.clipboard?.writeText(text).catch(() => {});
  }
  say(message);
}

export async function toggleFavorite(item: OutputItem): Promise<void> {
  try {
    const updated = await studio.library.setFavorite(item.sidecarPath, !item.favorite);
    useLibraryStore.getState().upsert(updated);
  } catch (e) {
    whisperError(toStudioError(e));
  }
}

export { outputUrl };
