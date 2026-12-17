import initSqlJs, { type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type { ExecutionRequest, ExecutionResult, SqlTableResult } from '@vexora/shared';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: () => sqlWasmUrl,
    });
  }
  return sqlJsPromise;
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i] ?? '';
    const next = sql[i + 1] ?? '';

    if (!inSingleQuote && !inDoubleQuote && ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i += 1;
      continue;
    }

    if (ch === "'" && !inDoubleQuote) {
      inSingleQuote = !inSingleQuote;
    } else if (ch === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
    }

    if (ch === ';' && !inSingleQuote && !inDoubleQuote) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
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
    const statements = splitSqlStatements(entry.content);
    const tables: SqlTableResult[] = [];
    const textLines: string[] = [];

    for (const stmt of statements) {
      const results = db.exec(stmt);
      if (results.length === 0) {
        textLines.push(`OK: ${stmt.split(/\s+/)[0]?.toUpperCase() ?? 'STATEMENT'} (${db.getRowsModified()} row(s) affected)`);
      } else {
        for (const r of results) {
          tables.push({
            statement: stmt,
            columns: r.columns,
            rows: r.values,
          });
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

    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'sql',
      status: 'ok',
      stdout: textLines.join('\n') || 'Executed 0 statements.',
      stderr: '',
      exitCode: 0,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: false,
      sqlTables: tables,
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
