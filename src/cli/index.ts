#!/usr/bin/env node
import { AppError, formatError, InvalidArgumentError } from '../core/errors.ts';
import { ensureDir, moveFile, writeJsonFile } from '../core/fs.ts';
import { createManifest, loadManifest } from '../validation/manifest.ts';
import { planMigration, resolveOptions, verifyMigration, inspectManifest } from '../core/manifest.ts';
import { parseArgs, usageText } from './args.ts';
import type { CommandOptions } from '../core/types.ts';

