import { InvalidArgumentError } from '../core/errors.ts';
import type { CommandOptions, ChecksumAlgorithm } from '../core/types.ts';

export type CommandName = 'plan' | 'migrate' | 'verify' | 'inspect' | 'help';

export interface ParsedArgs {
  command: CommandName;
  options: CommandOptions;
}

const COMMANDS = new Set<CommandName>(['plan', 'migrate', 'verify', 'inspect', 'help']);
const ALGORITHMS = new Set<ChecksumAlgorithm>(['sha256', 'sha1', 'md5']);
const VALUE_FLAGS = new Set(['--root', '--archive-root', '--manifest', '--algorithm']);
const BOOL_FLAGS = new Set(['--dry-run', '--force', '--help', '-h']);

export function usageText(): string {
  return [
    'Usage: node src/cli/index.ts <command> [options]',
    '',
    'Commands:',
    '  plan     Build data/manifest.json without moving any reports',
    '  migrate  Move reports into content/<year>/ and write the manifest',
    '  verify   Compare originals, archived files and manifest checksums',
    '  inspect  Validate manifest structure and archived file checksums',
    '  help     Show this message',
    '',
    'Options:',
    '  --root <dir>           Directory containing source reports (default: .)',
    '  --archive-root <dir>   Archive root directory (default: content)',
    '  --manifest <path>      Manifest file path (default: data/manifest.json)',
    '  --algorithm <name>     sha256 | sha1 | md5 (default: sha256)',
    '  --dry-run              Do not write or move files (for migrate)',
    '  --force                Overwrite existing manifest/archived files',
    '  --help, -h             Show help',
  ].join('\n');
}

/** Parses CLI argv (without node and script name) into a validated command + options. */
export function parseArgs(argv: string[]): ParsedArgs {
  const command = argv[0] as CommandName | undefined;
  if (!command || !COMMANDS.has(command)) {
    throw new InvalidArgumentError(
      `unknown or missing command: ${command ?? '(none)'}\n${usageText()}`,
    );
  }

  const flags: Record<string, string | boolean> = {};
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    if (VALUE_FLAGS.has(token)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new InvalidArgumentError(`missing value for ${token}`);
      }
      flags[token] = value;
      i += 1;
    } else if (BOOL_FLAGS.has(token)) {
      flags[token] = true;
    } else {
      throw new InvalidArgumentError(`unknown option: ${token}`);
    }
  }

  const algorithm = (flags['--algorithm'] ?? 'sha256') as ChecksumAlgorithm;
  if (!ALGORITHMS.has(algorithm)) {
    throw new InvalidArgumentError(`unsupported algorithm: ${algorithm}`);
  }

  return {
    command,
    options: {
      root: (flags['--root'] as string | undefined) ?? '.',
      archiveRoot: (flags['--archive-root'] as string | undefined) ?? 'content',
      manifestPath: (flags['--manifest'] as string | undefined) ?? 'data/manifest.json',
      algorithm,
      dryRun: Boolean(flags['--dry-run']),
      force: Boolean(flags['--force']),
    },
  };
}
