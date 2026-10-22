import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkManifestShape,
  collectEntries,
  inspectManifest,
  resolveOptions,
  verifyMigration,
} from '../src/core/manifest.ts';
import { createManifest, loadManifest, validateManifestShape } from '../src/validation/manifest.ts';
import { computeChecksum } from '../src/core/hash.ts';
import { InvalidManifestError } from '../src/core/errors.ts';
import type { ManifestEntry } from '../src/core/types.ts';

