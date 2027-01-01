/**
 * Frostline Curling Club — static browser game submission hand-in script.
 *
 * Stages the `game/` bundle and optional `screenshots/` directory located
 * beside this file into the target output directory, then runs the vendored
 * dossier builder to validate submission caps and emit `dossier.json`.
 *
 * Local usage (Node 22+):
 *   MAKEFUN_OUTPUT_DIR=./tmp-output node main.ts
 *
 * When MAKEFUN_OUTPUT_DIR is unset, output is written to `/output`.
 */

import { cp, mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const DEFAULT_OUTPUT_DIR = "/output";
const ENTRY_DIR = path.dirname(fileURLToPath(import.meta.url));

const SUBMISSION_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: {
    max: 4,
    max_bytes: 262144,
  },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function resolveOutputDir(): string {
  const configured = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_OUTPUT_DIR;
}

async function copyDirectoryIfPresent(
  sourceDir: string,
  targetDir: string,
): Promise<boolean> {
  try {
    const info = await stat(sourceDir);
    if (!info.isDirectory()) {
      return false;
    }
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }
    throw error;
  }

  await cp(sourceDir, targetDir, { recursive: true, force: true });
  return true;
}

function reportRefusal(error: DossierError): void {
  const reason = error.message || "Submission failed dossier validation.";
  process.stderr.write(
    `Frostline Curling Club hand-in refused: ${reason}\n`,
  );
}

function formatDossierPayload(dossier: unknown): string {
  return typeof dossier === "string"
    ? dossier
    : `${JSON.stringify(dossier, null, 2)}\n`;
}

async function stageSubmission(): Promise<void> {
  const outputDir = resolveOutputDir();
  const sourceGameDir = path.join(ENTRY_DIR, "game");
  const sourceScreenshotsDir = path.join(ENTRY_DIR, "screenshots");

  const targetGameDir = path.join(outputDir, "game");
  const targetScreenshotsDir = path.join(outputDir, "screenshots");
  const dossierPath = path.join(outputDir, "dossier.json");

  await mkdir(outputDir, { recursive: true });
  await cp(sourceGameDir, targetGameDir, { recursive: true, force: true });
  await mkdir(targetScreenshotsDir, { recursive: true });
  await copyDirectoryIfPresent(sourceScreenshotsDir, targetScreenshotsDir);

  let dossier: unknown;
  try {
    dossier = await buildDossier(outputDir, SUBMISSION_CAPS);
  } catch (error: unknown) {
    if (error instanceof DossierError) {
      reportRefusal(error);
      process.exitCode = 1;
      return;
    }
    throw error;
  }

  await writeFile(dossierPath, formatDossierPayload(dossier), "utf8");
}

await stageSubmission();
