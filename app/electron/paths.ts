/**
 * Install-tree and config resolution (API_CONTRACT.md §2.1–2.3).
 * The resolved absolute paths are passed to the engine and studio-core; nothing else guesses.
 */
import { app } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { StudioPaths } from "../src/shared/contract";

const DEFAULT_ROOT = "C:\\Users\\winbloat\\Studio";
/** The one models location: the shared per-user store, outside the install tree (API_CONTRACT.md §2.3). */
const DEFAULT_MODELS = path.join(os.homedir(), "Models", "studio");

export interface StudioConfigFile {
  pythonExe?: string;
  modelsDir?: string;
  outputsDir?: string;
}

export interface ResolvedConfig {
  root: string;
  appDir: string;
  rendererDir: string;
  pythonExe: string;
  modelsDir: string;
  outputsDir: string;
  logsDir: string;
  userDataDir: string;
  coreExe: string;
  engineScript: string;
  iconPath: string;
  devServerUrl: string | null;
}

function exists(p: string): boolean {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
}

/** Studio root: `STUDIO_ROOT`, else the parent of `app\` in development, else the default install path. */
function resolveRoot(): string {
  const env = str(process.env.STUDIO_ROOT);
  if (env) return path.resolve(env);
  if (!app.isPackaged) {
    const candidate = path.resolve(app.getAppPath(), "..");
    if (exists(path.join(candidate, "docs")) || exists(path.join(candidate, "engine"))) return candidate;
  }
  return DEFAULT_ROOT;
}

function configPath(root: string): string {
  return path.join(root, "studio.config.json");
}

function parseConfig(raw: string): StudioConfigFile {
  const parsed: unknown = JSON.parse(raw.replace(/^\uFEFF/, ""));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const o = parsed as Record<string, unknown>;
  return {
    pythonExe: str(o.pythonExe),
    modelsDir: str(o.modelsDir),
    outputsDir: str(o.outputsDir),
  };
}

function reportConfigError(file: string, err: unknown): void {
  if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
    console.error(`[studio] cannot read ${file}: ${String(err)}`);
  }
}

/** Synchronous read, for startup (`resolveConfig`) only. */
export function readConfigFile(root: string): StudioConfigFile {
  const file = configPath(root);
  try {
    return parseConfig(fs.readFileSync(file, "utf8"));
  } catch (err) {
    reportConfigError(file, err);
    return {};
  }
}

let resolved: ResolvedConfig | null = null;

/** Must be called after `app.setPath("userData", …)`. */
export function resolveConfig(): ResolvedConfig {
  if (resolved) return resolved;
  const root = resolveRoot();
  const cfg = readConfigFile(root);
  const appDir = app.getAppPath();

  const pythonExe = cfg.pythonExe ?? path.join(root, "runtime", "python_embeded", "python.exe");
  const modelsDir = cfg.modelsDir ?? DEFAULT_MODELS;
  const outputsDir = cfg.outputsDir ?? path.join(root, "outputs");
  const coreExe = app.isPackaged
    ? path.join(process.resourcesPath, "studio-core.exe")
    : path.join(root, "core", "target", "release", "studio-core.exe");

  const devServerUrl =
    str(process.env.STUDIO_DEV_SERVER_URL) ??
    str(process.env.VITE_DEV_SERVER_URL) ??
    (process.argv.includes("--dev") ? "http://localhost:5173" : null);

  resolved = {
    root,
    appDir,
    rendererDir: str(process.env.STUDIO_RENDERER_DIR) ? path.resolve(process.env.STUDIO_RENDERER_DIR as string) : path.join(appDir, "dist"),
    pythonExe: path.resolve(pythonExe),
    modelsDir: path.resolve(modelsDir),
    outputsDir: path.resolve(outputsDir),
    logsDir: path.join(root, "logs"),
    userDataDir: app.getPath("userData"),
    coreExe,
    engineScript: path.join(root, "engine", "run_engine.py"),
    iconPath: path.join(appDir, "assets", "studio.ico"),
    devServerUrl,
  };
  try {
    fs.mkdirSync(resolved.logsDir, { recursive: true });
    fs.mkdirSync(resolved.outputsDir, { recursive: true });
  } catch {
    /* reported later by the features that need them */
  }
  return resolved;
}

export function studioPaths(c: ResolvedConfig): StudioPaths {
  return {
    root: c.root,
    modelsDir: c.modelsDir,
    outputsDir: c.outputsDir,
    logsDir: c.logsDir,
    userDataDir: c.userDataDir,
    coreExe: c.coreExe,
  };
}
