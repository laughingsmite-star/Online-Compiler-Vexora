import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_EXECUTION_LIMITS,
  normalizeJudgeOutput,
  sanitizeArchivePath,
  truncateOutputText,
  type ExecutionRequest,
  type ExecutionResult,
  type JudgeVerdict,
  type LanguageId,
} from '@vexora/shared';

interface ProcessOutput {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  truncated: boolean;
  durationMs: number;
}

function commandExists(cmd: string, args: string[] = ['--version']): boolean {
  try {
    execFileSync(cmd, args, { stdio: 'ignore', timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

export function detectNativeCompilers(): LanguageId[] {
  const available: LanguageId[] = [];
  if (commandExists('gcc')) available.push('c');
  if (commandExists('g++')) available.push('cpp');
  if (commandExists('javac', ['-version']) && commandExists('java', ['-version'])) {
    available.push('java');
  }
  return available;
}

function runProcess(
  command: string,
  args: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number,
  maxOutputBytes: number
): Promise<ProcessOutput> {
  return new Promise((resolve) => {
    const start = performance.now();
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(command, args, {
        cwd,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          PATH: process.env.PATH ?? '',
          LANG: 'C.UTF-8',
        },
        windowsHide: true,
      });
    } catch (err) {
      resolve({
        stdout: '',
        stderr: err instanceof Error ? err.message : String(err),
        exitCode: 1,
        timedOut: false,
        truncated: false,
        durationMs: Math.round(performance.now() - start),
      });
      return;
    }

    let stdout = '';
    let stderr = '';
    let totalBytes = 0;
    let truncated = false;
    let timedOut = false;

    const killTimer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    const appendChunk = (target: 'stdout' | 'stderr', chunk: Buffer) => {
      const remaining = maxOutputBytes - totalBytes;
      if (remaining <= 0) {
        truncated = true;
        return;
      }
      const slice = chunk.subarray(0, remaining);
      totalBytes += slice.length;
      if (slice.length < chunk.length) truncated = true;
      if (target === 'stdout') stdout += slice.toString('utf8');
      else stderr += slice.toString('utf8');
    };

    child.stdout?.on('data', (chunk: Buffer) => appendChunk('stdout', chunk));
    child.stderr?.on('data', (chunk: Buffer) => appendChunk('stderr', chunk));

    child.on('error', (err) => {
      clearTimeout(killTimer);
      resolve({
        stdout,
        stderr: stderr ? `${stderr}\n${err.message}` : err.message,
        exitCode: 1,
        timedOut,
        truncated,
        durationMs: Math.round(performance.now() - start),
      });
    });

    child.on('close', (exitCode) => {
      clearTimeout(killTimer);
      resolve({
        stdout,
        stderr,
        exitCode,
        timedOut,
        truncated,
        durationMs: Math.round(performance.now() - start),
      });
    });

    if (stdin) {
      child.stdin?.write(stdin);
    }
    child.stdin?.end();
  });
}

function resolveJavaMainClass(entryFile: string, source: string): string {
  const publicMatch = source.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
  if (publicMatch?.[1]) return publicMatch[1];
  const base = path.basename(entryFile, path.extname(entryFile));
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(base) ? base : 'Main';
}

export async function executeNativeJob(req: ExecutionRequest): Promise<ExecutionResult> {
  const limits = {
    timeoutMs: Math.min(req.limits?.timeoutMs ?? DEFAULT_EXECUTION_LIMITS.timeoutMs, 10000),
    maxOutputBytes: Math.min(
      req.limits?.maxOutputBytes ?? DEFAULT_EXECUTION_LIMITS.maxOutputBytes,
      DEFAULT_EXECUTION_LIMITS.maxOutputBytes
    ),
  };

  if (req.language !== 'c' && req.language !== 'cpp' && req.language !== 'java') {
    return {
      executionId: req.executionId,
      language: req.language,
      status: 'unavailable',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: 0,
      truncatedOutput: false,
      unavailableReason: `Native sandbox only executes c, cpp, and java (received ${req.language}).`,
    };
  }

  const jobDir = await mkdtemp(path.join(os.tmpdir(), `vexora-${randomUUID().slice(0, 8)}-`));
  try {
    const writtenPaths: string[] = [];
    for (const file of req.files) {
      const cleanRel = sanitizeArchivePath(file.path);
      const dest = path.join(jobDir, cleanRel);
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, file.content, 'utf8');
      writtenPaths.push(cleanRel);
    }

    const cleanEntry = sanitizeArchivePath(req.entryFile);
    const entryFull = path.join(jobDir, cleanEntry);
    const entryFileObj = req.files.find((f) => sanitizeArchivePath(f.path) === cleanEntry);
    if (!entryFileObj) {
      return {
        executionId: req.executionId,
        language: req.language,
        status: 'runtime_error',
        stdout: '',
        stderr: `Entry file "${cleanEntry}" not found in job payload.`,
        exitCode: 1,
        durationMs: 0,
        truncatedOutput: false,
      };
    }

    if (req.language === 'c' || req.language === 'cpp') {
      const compiler = req.language === 'c' ? 'gcc' : 'g++';
      const ext = req.language === 'c' ? '.c' : '.cpp';
      const sources = writtenPaths.filter((p) => p.endsWith(ext));
      const compileSources = sources.length > 0 ? sources : [cleanEntry];
      const outBinary = path.join(
        jobDir,
        process.platform === 'win32' ? 'program.exe' : 'program.out'
      );
      const stdFlag = req.language === 'c' ? '-std=c17' : '-std=c++20';

      const compileRes = await runProcess(
        compiler,
        [stdFlag, '-O2', '-Wall', ...compileSources, '-o', outBinary],
        jobDir,
        '',
        8000,
        limits.maxOutputBytes
      );

      if (compileRes.timedOut || compileRes.exitCode !== 0) {
        const comp = truncateOutputText(
          compileRes.stderr || compileRes.stdout || 'Compilation failed.',
          limits.maxOutputBytes
        );
        return {
          executionId: req.executionId,
          language: req.language,
          status: compileRes.timedOut ? 'tle' : 'compile_error',
          stdout: '',
          stderr: comp.text,
          compileOutput: comp.text,
          exitCode: compileRes.exitCode,
          durationMs: compileRes.durationMs,
          truncatedOutput: comp.truncated,
        };
      }

      const runRes = await runProcess(
        outBinary,
        [],
        jobDir,
        req.stdin,
        limits.timeoutMs,
        limits.maxOutputBytes
      );

      return {
        executionId: req.executionId,
        language: req.language,
        status: runRes.timedOut ? 'tle' : runRes.exitCode === 0 ? 'ok' : 'runtime_error',
        stdout: runRes.stdout,
        stderr: runRes.timedOut
          ? `Execution timed out after ${limits.timeoutMs} ms.`
          : runRes.stderr,
        exitCode: runRes.exitCode,
        durationMs: runRes.durationMs,
        truncatedOutput: runRes.truncated,
      };
    }

    // Java execution
    const mainClass = resolveJavaMainClass(entryFull, entryFileObj.content);
    const javaSources = writtenPaths.filter((p) => p.endsWith('.java'));
    const compileRes = await runProcess(
      'javac',
      ['-encoding', 'UTF-8', ...(javaSources.length > 0 ? javaSources : [cleanEntry])],
      jobDir,
      '',
      10000,
      limits.maxOutputBytes
    );

    if (compileRes.timedOut || compileRes.exitCode !== 0) {
      const comp = truncateOutputText(
        compileRes.stderr || compileRes.stdout || 'Java compilation failed.',
        limits.maxOutputBytes
      );
      return {
        executionId: req.executionId,
        language: req.language,
        status: compileRes.timedOut ? 'tle' : 'compile_error',
        stdout: '',
        stderr: comp.text,
        compileOutput: comp.text,
        exitCode: compileRes.exitCode,
        durationMs: compileRes.durationMs,
        truncatedOutput: comp.truncated,
      };
    }

    const runRes = await runProcess(
      'java',
      ['-Xmx128m', '-cp', jobDir, mainClass],
      jobDir,
      req.stdin,
      limits.timeoutMs,
      limits.maxOutputBytes
    );

    return {
      executionId: req.executionId,
      language: req.language,
      status: runRes.timedOut ? 'tle' : runRes.exitCode === 0 ? 'ok' : 'runtime_error',
      stdout: runRes.stdout,
      stderr: runRes.timedOut ? `Execution timed out after ${limits.timeoutMs} ms.` : runRes.stderr,
      exitCode: runRes.exitCode,
      durationMs: runRes.durationMs,
      truncatedOutput: runRes.truncated,
    };
  } finally {
    await rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}

export interface JudgeBatchRequest {
  language: LanguageId;
  sourceCode: string;
  timeLimitMs?: number;
  testCases: Array<{ input: string; expectedOutput: string }>;
}

export interface JudgeBatchResult {
  verdict: JudgeVerdict;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  message: string;
}

export async function executeJudgeBatch(req: JudgeBatchRequest): Promise<JudgeBatchResult> {
  const totalCount = req.testCases.length;
  const timeLimitMs = Math.min(req.timeLimitMs ?? 2000, 5000);
  if (totalCount === 0) {
    return {
      verdict: 'unavailable',
      passedCount: 0,
      totalCount: 0,
      runtimeMs: 0,
      message: 'Problem has no configured test cases.',
    };
  }

  const jobDir = await mkdtemp(path.join(os.tmpdir(), `vexora-judge-${randomUUID().slice(0, 8)}-`));
  try {
    let runCmd = '';
    let runArgs: string[] = [];

    if (req.language === 'python') {
      const pyBin = commandExists('python3') ? 'python3' : commandExists('python') ? 'python' : '';
      if (!pyBin) {
        return {
          verdict: 'unavailable',
          passedCount: 0,
          totalCount,
          runtimeMs: 0,
          message: 'Python runtime unavailable in judge sandbox.',
        };
      }
      const pyPath = path.join(jobDir, 'solution.py');
      await writeFile(pyPath, req.sourceCode, 'utf8');
      runCmd = pyBin;
      runArgs = [pyPath];
    } else if (req.language === 'javascript') {
      const jsPath = path.join(jobDir, 'solution.js');
      await writeFile(jsPath, req.sourceCode, 'utf8');
      runCmd = process.execPath;
      runArgs = [jsPath];
    } else if (req.language === 'c' || req.language === 'cpp') {
      const compiler = req.language === 'c' ? 'gcc' : 'g++';
      const srcFile = req.language === 'c' ? 'solution.c' : 'solution.cpp';
      const outBin = path.join(jobDir, process.platform === 'win32' ? 'sol.exe' : 'sol.out');
      await writeFile(path.join(jobDir, srcFile), req.sourceCode, 'utf8');
      const comp = await runProcess(
        compiler,
        [req.language === 'c' ? '-std=c17' : '-std=c++20', '-O2', srcFile, '-o', outBin],
        jobDir,
        '',
        8000,
        16384
      );
      if (comp.timedOut || comp.exitCode !== 0) {
        return {
          verdict: comp.timedOut ? 'tle' : 'compile_error',
          passedCount: 0,
          totalCount,
          runtimeMs: comp.durationMs,
          message: comp.stderr || 'Compilation failed.',
        };
      }
      runCmd = outBin;
      runArgs = [];
    } else if (req.language === 'java') {
      const mainClass = resolveJavaMainClass('Main.java', req.sourceCode);
      const srcName = `${mainClass}.java`;
      await writeFile(path.join(jobDir, srcName), req.sourceCode, 'utf8');
      const comp = await runProcess('javac', [srcName], jobDir, '', 10000, 16384);
      if (comp.timedOut || comp.exitCode !== 0) {
        return {
          verdict: comp.timedOut ? 'tle' : 'compile_error',
          passedCount: 0,
          totalCount,
          runtimeMs: comp.durationMs,
          message: comp.stderr || 'Java compilation failed.',
        };
      }
      runCmd = 'java';
      runArgs = ['-Xmx128m', '-cp', jobDir, mainClass];
    } else {
      return {
        verdict: 'unavailable',
        passedCount: 0,
        totalCount,
        runtimeMs: 0,
        message: `Server judge does not support ${req.language} yet.`,
      };
    }

    let passedCount = 0;
    let maxRuntimeMs = 0;

    for (let i = 0; i < req.testCases.length; i++) {
      const tc = req.testCases[i]!;
      const res = await runProcess(runCmd, runArgs, jobDir, tc.input, timeLimitMs, 65536);
      maxRuntimeMs = Math.max(maxRuntimeMs, res.durationMs);

      if (res.timedOut) {
        return {
          verdict: 'tle',
          passedCount,
          totalCount,
          runtimeMs: maxRuntimeMs,
          message: `Time limit exceeded on test case ${i + 1}.`,
        };
      }
      if (res.exitCode !== 0) {
        return {
          verdict: 'runtime_error',
          passedCount,
          totalCount,
          runtimeMs: maxRuntimeMs,
          message: `Runtime error on test case ${i + 1}: ${res.stderr.slice(0, 300)}`,
        };
      }
      if (normalizeJudgeOutput(res.stdout) !== normalizeJudgeOutput(tc.expectedOutput)) {
        return {
          verdict: 'wrong_answer',
          passedCount,
          totalCount,
          runtimeMs: maxRuntimeMs,
          message: `Wrong answer on test case ${i + 1}.`,
        };
      }
      passedCount += 1;
    }

    return {
      verdict: 'accepted',
      passedCount,
      totalCount,
      runtimeMs: maxRuntimeMs,
      message: `Accepted (${passedCount}/${totalCount} test cases passed).`,
    };
  } finally {
    await rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}
