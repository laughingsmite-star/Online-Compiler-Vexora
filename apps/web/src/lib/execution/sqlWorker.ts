import initSqlJs, { type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type {
  ExecutionEvent,
  ExecutionRequest,
  ExecutionResult,
  ExecutionTrace,
  SqlTableResult,
} from '@vexora/shared';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: () => sqlWasmUrl,
    });
  }
  return sqlJsPromise;
}

interface SqlStatementInfo {
  statement: string;
  startLine: number;
}

function splitSqlStatementsWithLines(sql: string): SqlStatementInfo[] {
  const statements: SqlStatementInfo[] = [];
  let current = '';
  let currentStartLine = 1;
  let line = 1;
  let hasNonWhitespace = false;
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i] ?? '';
    const next = sql[i + 1] ?? '';

    if (ch === '\n') line += 1;

    if (!inSingleQuote && !inDoubleQuote && ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i += 1;
      line += 1;
      continue;
    }

    if (!hasNonWhitespace && !/\s/.test(ch)) {
      hasNonWhitespace = true;
      currentStartLine = line;
    }

    if (ch === "'" && !inDoubleQuote) {
      inSingleQuote = !inSingleQuote;
    } else if (ch === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
    }

    if (ch === ';' && !inSingleQuote && !inDoubleQuote) {
      const trimmed = current.trim();
      if (trimmed) {
        statements.push({ statement: trimmed, startLine: currentStartLine });
      }
      current = '';
      hasNonWhitespace = false;
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) {
    statements.push({ statement: tail, startLine: currentStartLine });
  }
  return statements;
}

self.onmessage = async (event: MessageEvent<ExecutionRequest>) => {
  const req = event.data;
  const start = performance.now();
  const entry = req.files.find((f) => f.path === req.entryFile);

  if (!entry) {
    const missing: ExecutionResult = {
      executionId: req.executionId,
      language: 'sql',
      status: 'runtime_error',
      stdout: '',
      stderr: `Entry file "${req.entryFile}" not found.`,
      exitCode: 1,
      durationMs: 0,
      truncatedOutput: false,
    };
    self.postMessage(missing);
    return;
  }

  let db: InstanceType<SqlJsStatic['Database']> | null = null;
  try {
    const SQL = await getSqlJs();
    db = new SQL.Database();
    const statements = splitSqlStatementsWithLines(entry.content);
    const tables: SqlTableResult[] = [];
    const textLines: string[] = [];
    const traceEvents: ExecutionEvent[] = [];

    if (req.mode === 'trace') {
      traceEvents.push({
        id: traceEvents.length,
        type: 'program_start',
        file: entry.path,
        line: 1,
        frameId: 'sql',
        data: { frameName: 'sqlite-session', depth: 0 },
      });
    }

    for (const { statement, startLine } of statements) {
      if (req.mode === 'trace') {
        traceEvents.push({
          id: traceEvents.length,
          type: 'line',
          file: entry.path,
          line: startLine,
          frameId: 'sql',
          data: { message: statement },
        });
      }

      const results = db.exec(statement);
      if (results.length === 0) {
        const msg = `OK: ${statement.split(/\s+/)[0]?.toUpperCase() ?? 'STATEMENT'} (${db.getRowsModified()} row(s) affected)`;
        textLines.push(msg);
        if (req.mode === 'trace') {
          traceEvents.push({
            id: traceEvents.length,
            type: 'stdout',
            file: entry.path,
            line: startLine,
            frameId: 'sql',
            data: { output: `${msg}\n` },
          });
        }
      } else {
        for (const r of results) {
          tables.push({
            statement,
            columns: r.columns,
            rows: r.values,
          });
          if (req.mode === 'trace') {
            traceEvents.push({
              id: traceEvents.length,
              type: 'sql_result',
              file: entry.path,
              line: startLine,
              frameId: 'sql',
              data: {
                message: statement,
                columns: r.columns,
                rows: r.values.slice(0, 50),
              },
            });
          }
          textLines.push(r.columns.join(' | '));
          textLines.push(r.columns.map(() => '---').join(' | '));
          for (const row of r.values.slice(0, 100)) {
            textLines.push(row.map((v) => String(v ?? 'NULL')).join(' | '));
          }
          if (r.values.length > 100) {
            textLines.push(`...(${r.values.length - 100} more rows)`);
          }
        }
      }
    }

    if (req.mode === 'trace') {
      traceEvents.push({
        id: traceEvents.length,
        type: 'program_end',
        file: entry.path,
        line: statements[statements.length - 1]?.startLine ?? 1,
        frameId: 'sql',
        data: {},
      });
    }

    const durationMs = Math.round(performance.now() - start);
    let trace: ExecutionTrace | undefined;
    if (req.mode === 'trace') {
      trace = {
        version: '1.0',
        executionId: req.executionId,
        language: 'sql',
        entryFile: entry.path,
        metadata: {
          runtimeName: 'sql.js',
          runtimeVersion: '1.13.0',
          durationMs,
          totalEvents: traceEvents.length,
          truncated: false,
        },
        coverage: {
          lineExecution: true,
          variables: false,
          callStack: false,
          heapModel: 'none',
          pointers: false,
          recursion: false,
          limitations: [
            'SQL trace captures statement-level execution and result-table snapshots rather than procedural variables or stack frames.',
          ],
        },
        events: traceEvents,
      };
    }

    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'sql',
      status: 'ok',
      stdout: textLines.join('\n') || 'Executed 0 statements.',
      stderr: '',
      exitCode: 0,
      durationMs,
      truncatedOutput: false,
      sqlTables: tables,
      ...(trace ? { trace } : {}),
    };
    self.postMessage(result);
  } catch (err) {
    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'sql',
      status: 'runtime_error',
      stdout: '',
      stderr: err instanceof Error ? err.message : String(err),
      exitCode: 1,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: false,
    };
    self.postMessage(result);
  } finally {
    db?.close();
  }
};
