#!/usr/bin/env node
import { AppError, formatError, InvalidArgumentError } from '../core/errors.ts';
import { ensureDir, moveFile, writeJsonFile } from '../core/fs.ts';
import { createManifest, loadManifest } from '../validation/manifest.ts';
import { planMigration, resolveOptions, verifyMigration, inspectManifest } from '../core/manifest.ts';
import { parseArgs, usageText } from './args.ts';
import type { CommandOptions } from '../core/types.ts';

async function runMigrate(options: CommandOptions): Promise<void> {
  const { manifest, skipped } = await planMigration(options);
  const existing = await loadManifest(options.manifestPath, { verifyFiles: false }).catch(
    (error: unknown) => {
      if (error instanceof AppError && error.code === 'FILE_NOT_FOUND') return null;
      throw error;
    },
  );
  if (existing && !options.force && !options.dryRun) {
    throw new InvalidArgumentError(
      `manifest already exists at "${options.manifestPath}"; pass --force to overwrite`,
    );
  }

  if (options.dryRun) {
    console.log(
      `[dry-run] would migrate ${manifest.count} report(s), skip ${skipped} non-report file(s)`,
    );
    for (const entry of manifest.entries) {
      console.log(`  ${entry.originalPath} -> ${entry.archivedPath} (${entry.checksum.slice(0, 12)})`);
    }
    return;
  }

  const previousByOriginal = new Map(
    (existing?.entries ?? []).map((entry) => [entry.originalPath, entry]),
  );
  let moved = 0;
  let reused = 0;
  for (const entry of manifest.entries) {
    const previous = previousByOriginal.get(entry.originalPath);
    if (previous && previous.checksum === entry.checksum) {
      await moveFile(entry.originalPath, entry.archivedPath, options.force);
      reused += 1;
    } else {
      await moveFile(entry.originalPath, entry.archivedPath, options.force);
      moved += 1;
    }
  }
  await writeJsonFile(options.manifestPath, manifest);
  console.log(
    `Migrated ${manifest.count} report(s) (${moved} new, ${reused} unchanged), skipped ${skipped} non-report file(s).`,
  );
  console.log(`Manifest written to ${options.manifestPath}`);
}
