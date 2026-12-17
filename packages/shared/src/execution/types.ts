import type { LanguageId } from '../languages/registry.js';
import type { ExecutionTrace } from '../trace/schema.js';

export type ExecutionMode = 'run' | 'trace' | 'judge';

export type ExecutionStatus =
  | 'ok'
  | 'compile_error'
  | 'runtime_error'
  | 'tle'
  | 'mle'
  | 'unavailable';

export interface ExecutionLimits {
  timeoutMs: number;
  memoryMb: number;
  maxOutputBytes: number;
  maxTraceEvents: number;
}

export const DEFAULT_EXECUTION_LIMITS: ExecutionLimits = {
  timeoutMs: 5000,
  memoryMb: 128,
  maxOutputBytes: 65536,
  maxTraceEvents: 5000,
};

export interface ExecutionFileInput {
  path: string;
  content: string;
}

export interface ExecutionRequest {
  executionId: string;
  language: LanguageId;
  files: ExecutionFileInput[];
  entryFile: string;
  stdin: string;
  mode: ExecutionMode;
  limits?: Partial<ExecutionLimits>;
}

export interface SqlTableResult {
  statement: string;
  columns: string[];
  rows: unknown[][];
}

export interface ExecutionResult {
  executionId: string;
  language: LanguageId;
  status: ExecutionStatus;
  stdout: string;
  stderr: string;
  compileOutput?: string;
  exitCode: number | null;
  durationMs: number;
  memoryKb?: number;
  truncatedOutput: boolean;
  unavailableReason?: string;
  sqlTables?: SqlTableResult[];
  trace?: ExecutionTrace;
}

export interface SandboxHealthStatus {
  online: boolean;
  languages: LanguageId[];
  mode: 'local' | 'remote' | 'unconfigured';
  message: string;
  checkedAt: number;
}

const VALID_LANGUAGES = new Set<string>([
  'python',
  'c',
  'cpp',
  'java',
  'html',
  'css',
  'javascript',
  'typescript',
  'kotlin',
  'swift',
  'sql',
]);

export function validateExecutionRequest(req: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!req || typeof req !== 'object') {
    return { valid: false, errors: ['Execution request must be an object.'] };
  }
  const r = req as Partial<ExecutionRequest>;
  if (!r.executionId || typeof r.executionId !== 'string') {
    errors.push('Missing executionId.');
  }
  if (!r.language || !VALID_LANGUAGES.has(r.language)) {
    errors.push(`Invalid language: "${String(r.language)}".`);
  }
  if (!Array.isArray(r.files) || r.files.length === 0) {
    errors.push('At least one file is required.');
  } else if (r.files.length > 50) {
    errors.push('Too many files in execution request (max 50).');
  } else {
    let totalBytes = 0;
    for (const f of r.files) {
      if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') {
        errors.push('Each file must have string path and content.');
        break;
      }
      totalBytes += f.content.length;
    }
    if (totalBytes > 512 * 1024) {
      errors.push('Total source payload exceeds 512 KB limit.');
    }
  }
  if (!r.entryFile || typeof r.entryFile !== 'string') {
    errors.push('Missing entryFile.');
  }
  if (typeof r.stdin !== 'string') {
    errors.push('stdin must be a string.');
  } else if (r.stdin.length > 128 * 1024) {
    errors.push('stdin exceeds 128 KB limit.');
  }
  return { valid: errors.length === 0, errors };
}

export function truncateOutputText(
  text: string,
  maxBytes: number = DEFAULT_EXECUTION_LIMITS.maxOutputBytes
): { text: string; truncated: boolean } {
  if (text.length <= maxBytes) return { text, truncated: false };
  return {
    text: `${text.slice(0, maxBytes)}\n...[output truncated at ${maxBytes} bytes]`,
    truncated: true,
  };
}
