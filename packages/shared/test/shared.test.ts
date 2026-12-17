import { describe, expect, it } from 'vitest';
import {
  ALL_LANGUAGES,
  detectLanguageFromFilename,
  sanitizeArchivePath,
  truncateOutputText,
  validateExecutionRequest,
  validateExecutionTrace,
} from '../src/index.js';

describe('LANGUAGE_REGISTRY', () => {
  it('registers all 11 required programming languages', () => {
    const ids = ALL_LANGUAGES.map((l) => l.id).sort();
    expect(ids).toEqual([
      'c',
      'cpp',
      'css',
      'html',
      'java',
      'javascript',
      'kotlin',
      'python',
      'sql',
      'swift',
      'typescript',
    ]);
  });

  it('detects languages from file extensions', () => {
    expect(detectLanguageFromFilename('app/main.py')).toBe('python');
    expect(detectLanguageFromFilename('Main.java')).toBe('java');
    expect(detectLanguageFromFilename('styles.css')).toBe('css');
    expect(detectLanguageFromFilename('query.sql')).toBe('sql');
    expect(detectLanguageFromFilename('hello.kt')).toBe('kotlin');
    expect(detectLanguageFromFilename('hello.swift')).toBe('swift');
  });

  it('marks unconfigured native/future runtimes honestly as execute=false', () => {
    const c = ALL_LANGUAGES.find((l) => l.id === 'c');
    const kotlin = ALL_LANGUAGES.find((l) => l.id === 'kotlin');
    const swift = ALL_LANGUAGES.find((l) => l.id === 'swift');
    expect(c?.capabilities.execute).toBe(false);
    expect(kotlin?.capabilities.execute).toBe(false);
    expect(swift?.capabilities.execute).toBe(false);
  });
});

describe('sanitizeArchivePath', () => {
  it('normalizes valid relative paths', () => {
    expect(sanitizeArchivePath('src\\utils\\sort.py')).toBe('src/utils/sort.py');
    expect(sanitizeArchivePath('./main.ts')).toBe('main.ts');
  });

  it('rejects directory traversal and absolute paths', () => {
    expect(() => sanitizeArchivePath('../secret.txt')).toThrow();
    expect(() => sanitizeArchivePath('a/../../b.py')).toThrow();
    expect(() => sanitizeArchivePath('/etc/passwd')).toThrow();
    expect(() => sanitizeArchivePath('C:\\Windows\\system32')).toThrow();
    expect(() => sanitizeArchivePath('bad\0file.py')).toThrow();
  });
});

describe('validateExecutionTrace', () => {
  it('accepts a valid normalized trace', () => {
    const res = validateExecutionTrace({
      version: '1.0',
      executionId: 'exec-1',
      language: 'python',
      entryFile: 'main.py',
      metadata: {
        runtimeName: 'pyodide',
        runtimeVersion: '0.26',
        durationMs: 12,
        totalEvents: 2,
        truncated: false,
      },
      coverage: {
        lineExecution: true,
        variables: true,
        callStack: true,
        heapModel: 'educational-references',
        pointers: false,
        recursion: true,
        limitations: [],
      },
      events: [
        { id: 0, type: 'program_start', file: 'main.py', line: 1, data: {} },
        { id: 1, type: 'program_end', file: 'main.py', line: 1, data: {} },
      ],
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects non-contiguous event IDs', () => {
    const res = validateExecutionTrace({
      version: '1.0',
      executionId: 'exec-2',
      language: 'python',
      entryFile: 'main.py',
      coverage: {
        lineExecution: true,
        variables: false,
        callStack: false,
        heapModel: 'none',
        pointers: false,
        recursion: false,
        limitations: [],
      },
      events: [
        { id: 0, type: 'program_start', file: 'main.py', line: 1, data: {} },
        { id: 2, type: 'program_end', file: 'main.py', line: 1, data: {} },
      ],
    });
    expect(res.valid).toBe(false);
  });
});

describe('validateExecutionRequest & truncateOutputText', () => {
  it('validates well-formed execution payloads and rejects oversized or empty payloads', () => {
    expect(
      validateExecutionRequest({
        executionId: 'e1',
        language: 'python',
        entryFile: 'main.py',
        files: [{ path: 'main.py', content: 'print(1)' }],
        stdin: '',
        mode: 'run',
      }).valid
    ).toBe(true);

    expect(
      validateExecutionRequest({
        executionId: 'e2',
        language: 'unknown',
        entryFile: 'main.py',
        files: [],
        stdin: '',
      }).valid
    ).toBe(false);
  });

  it('truncates long output cleanly', () => {
    const out = truncateOutputText('a'.repeat(100), 20);
    expect(out.truncated).toBe(true);
    expect(out.text).toContain('output truncated at 20 bytes');
  });
});
