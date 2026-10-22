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

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  try {
    if (argv[0] === '--help' || argv[0] === '-h') {
      console.log(usageText());
      return 0;
    }
    const { command, options: rawOptions } = parseArgs(argv);
    if (command === 'help') {
      console.log(usageText());
      return 0;
    }
    const options = resolveOptions(rawOptions);
    await ensureDir(options.archiveRoot);

    switch (command) {
      case 'plan': {
        const { manifest, skipped } = await planMigration(options);
        if (!options.dryRun) {
          await writeJsonFile(options.manifestPath, manifest);
        }
        console.log(
          `${options.dryRun ? '[dry-run] ' : ''}Planned ${manifest.count} report(s), skipped ${skipped} non-report file(s).`,
        );
        break;
      }
      case 'migrate':
        await runMigrate(options);
        break;
      case 'verify': {
        const result = await verifyMigration(options);
        for (const message of result.messages) console.error(message);
        console.log(
          `Verified ${result.processed}/${result.scanned} entries (${result.skipped} issue(s)).`,
        );
        if (result.skipped > 0) return 1;
        break;
      }
      case 'inspect': {
        const result = await inspectManifest(options);
        console.log(result.messages[0]);
        break;
      }
    }
    return 0;
  } catch (error) {
    console.error(formatError(error));
    return error instanceof AppError ? error.exitCode : 1;
  }
}

const isDirectRun = process.argv[1] && /index\.(ts|mjs|js)$/.test(process.argv[1]);
if (isDirectRun) {
  main().then((code) => {
    process.exitCode = code;
  });
}
