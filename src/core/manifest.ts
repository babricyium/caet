import { computeChecksum, DEFAULT_CHECKSUM_ALGORITHM } from './hash.ts';
import type { ChecksumAlgorithm } from './hash.ts';
import { CollisionError, InvalidArgumentError } from './errors.ts';
import { listMarkdownFiles, readTextFile, safeRelativeTo, toPosixPath } from './fs.ts';
import type { CommandOptions, CommandResult, Manifest, ManifestEntry } from './types.ts';
import { buildArchivedPath, parseReportFilename } from '../parsers/filename.ts';
import { parseReportContent } from '../parsers/report.ts';
import { createManifest, loadManifest, validateManifestShape } from '../validation/manifest.ts';

/** Builds a manifest entry from a report file on disk. */
export async function buildEntry(
  filename: string,
  sourceRoot: string,
  archiveRoot: string,
  algorithm: ChecksumAlgorithm = DEFAULT_CHECKSUM_ALGORITHM,
): Promise<ManifestEntry> {
  const originalPath = safeRelativeTo(sourceRoot, `${sourceRoot}/${filename}`);
  const raw = await readTextFile(`${sourceRoot}/${filename}`);
  const parsed = parseReportContent(filename, raw);
  const checksum = computeChecksum(parsed.normalizedContent, algorithm);
  const archivedPath = buildArchivedPath(parsed.parts, archiveRoot);

  const entry: ManifestEntry = {
    ...parsed.parts,
    originalPath,
    archivedPath,
    checksum,
    algorithm,
    bytes: Buffer.byteLength(parsed.normalizedContent, 'utf8'),
  };
  if (parsed.title) entry.title = parsed.title;
  if (parsed.updatedAt) entry.updatedAt = parsed.updatedAt;
  return entry;
}

/** Discovers valid report files, skipping non-report markdown files deterministically. */
export async function collectEntries(
  sourceRoot: string,
  archiveRoot: string,
  algorithm: ChecksumAlgorithm = DEFAULT_CHECKSUM_ALGORITHM,
): Promise<{ entries: ManifestEntry[]; skipped: number }> {
  const filenames = await listMarkdownFiles(sourceRoot);
  const entries: ManifestEntry[] = [];
  const seenArchivePaths = new Set<string>();
  let skipped = 0;

  for (const filename of filenames) {
    try {
      const entry = await buildEntry(filename, sourceRoot, archiveRoot, algorithm);
      if (seenArchivePaths.has(entry.archivedPath)) {
        throw new CollisionError(entry.archivedPath, 'duplicate destination filename');
      }
      seenArchivePaths.add(entry.archivedPath);
      entries.push(entry);
    } catch (error) {
      if ((error as { code?: string }).code === 'INVALID_FILENAME') {
        skipped += 1;
        continue;
      }
      throw error;
    }
  }
  return { entries, skipped };
}

/** Resolves and validates CLI options with sensible defaults. */
export function resolveOptions(input: Partial<CommandOptions> = {}): CommandOptions {
  const root = input.root ?? '.';
  const archiveRoot = input.archiveRoot ?? 'content';
  const manifestPath = input.manifestPath ?? 'data/manifest.json';
  if (!root || !archiveRoot || !manifestPath) {
    throw new InvalidArgumentError('root, archiveRoot and manifestPath must be non-empty');
  }
  const algorithm = input.algorithm ?? DEFAULT_CHECKSUM_ALGORITHM;
  if (algorithm !== 'sha256' && algorithm !== 'sha1' && algorithm !== 'md5') {
    throw new InvalidArgumentError(`unsupported algorithm: ${String(algorithm)}`);
  }
  return {
    root: toPosixPath(root),
    archiveRoot: toPosixPath(archiveRoot),
    manifestPath: toPosixPath(manifestPath),
    algorithm,
    dryRun: Boolean(input.dryRun),
    force: Boolean(input.force),
  };
}

/** Builds the manifest without modifying any report files. */
export async function planMigration(options: CommandOptions): Promise<{
  manifest: Manifest;
  skipped: number;
}> {
  const { entries, skipped } = await collectEntries(
    options.root,
    options.archiveRoot,
    options.algorithm,
  );
  return {
    manifest: createManifest(entries, options.root, options.archiveRoot, options.algorithm),
    skipped,
  };
}

/**
 * Verifies every entry in the manifest against the corresponding original and
 * archived files, reporting missing or altered entries instead of throwing on
 * the first discrepancy.
 */
export async function verifyMigration(options: CommandOptions): Promise<CommandResult> {
  const manifest = await loadManifest(options.manifestPath, {
    algorithm: options.algorithm,
    verifyFiles: false,
  });
  const messages: string[] = [];
  let processed = 0;

  for (const entry of manifest.entries) {
    const errors: string[] = [];
    const original = await readTextFile(entry.originalPath).catch(() => null);
    const archived = await readTextFile(entry.archivedPath).catch(() => null);

    if (original === null) {
      errors.push('original file missing');
    } else {
      const checksum = computeChecksum(original, entry.algorithm);
      if (checksum !== entry.checksum) errors.push('original checksum mismatch');
    }
    if (archived === null) {
      errors.push('archived file missing');
    } else {
      const checksum = computeChecksum(archived, entry.algorithm);
      if (checksum !== entry.checksum) errors.push('archived checksum mismatch');
    }
    if (errors.length > 0) {
      messages.push(`${entry.archivedPath}: ${errors.join(', ')}`);
    } else {
      processed += 1;
    }
  }

  return {
    scanned: manifest.count,
    processed,
    skipped: manifest.count - processed,
    messages,
  };
}

/** Validates a manifest file and returns a summary. */
export async function inspectManifest(options: CommandOptions): Promise<CommandResult> {
  const manifest = await loadManifest(options.manifestPath, {
    algorithm: options.algorithm,
    verifyFiles: true,
  });
  return {
    scanned: manifest.count,
    processed: manifest.count,
    skipped: 0,
    messages: [`Manifest v${manifest.version} OK (${manifest.count} entries, ${manifest.algorithm})`],
  };
}

/** Validates manifest JSON syntax and structure without checking files. */
export async function checkManifestShape(options: CommandOptions): Promise<CommandResult> {
  const raw = await readTextFile(options.manifestPath);
  const manifest = validateManifestShape(JSON.parse(raw), { algorithm: options.algorithm });
  return {
    scanned: manifest.count,
    processed: manifest.count,
    skipped: 0,
    messages: [`Manifest shape OK (${manifest.count} entries)`],
  };
}
