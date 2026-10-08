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
