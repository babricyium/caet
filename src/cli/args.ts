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

