import ts from 'typescript';
import type {
  ExecutionEvent,
  ExecutionRequest,
  ExecutionResult,
  ExecutionTrace,
  SerializedValue,
} from '@vexora/shared';

function formatArg(arg: unknown): string {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

function instrumentSourceForTrace(source: string, isTypeScript: boolean): string {
  const sf = ts.createSourceFile(
    isTypeScript ? 'main.ts' : 'index.js',
    source,
    ts.ScriptTarget.ES2022,
    true,
    isTypeScript ? ts.ScriptKind.TS : ts.ScriptKind.JS
  );
  const f = ts.factory;

  const getLine = (node: ts.Node) => {
    const pos = node.getStart(sf);
    if (pos < 0) return 1;
    return sf.getLineAndCharacterOfPosition(pos).line + 1;
  };

  const makeCall = (fnName: string, args: ts.Expression[]) =>
    f.createExpressionStatement(
      f.createCallExpression(f.createIdentifier(fnName), undefined, args)
    );

  const extractAssignedRootIdentifier = (expr: ts.Expression): string | null => {
    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind;
      const isAssign =
        op === ts.SyntaxKind.EqualsToken ||
        op === ts.SyntaxKind.PlusEqualsToken ||
        op === ts.SyntaxKind.MinusEqualsToken ||
        op === ts.SyntaxKind.AsteriskEqualsToken ||
        op === ts.SyntaxKind.SlashEqualsToken;
      if (isAssign) {
        let left: ts.Expression = expr.left;
        while (ts.isElementAccessExpression(left) || ts.isPropertyAccessExpression(left)) {
          left = left.expression;
        }
        if (ts.isIdentifier(left)) return left.text;
      }
    }
    if (ts.isPostfixUnaryExpression(expr) || ts.isPrefixUnaryExpression(expr)) {
      const op = expr.operator;
      if (
        (op === ts.SyntaxKind.PlusPlusToken || op === ts.SyntaxKind.MinusMinusToken) &&
        ts.isIdentifier(expr.operand)
      ) {
        return expr.operand.text;
      }
    }
    return null;
  };

  const transformer: ts.TransformerFactory<ts.SourceFile> = (context) => {
    const instrumentStatements = (stmts: readonly ts.Statement[]): ts.Statement[] => {
      const out: ts.Statement[] = [];
      for (const stmt of stmts) {
        const line = getLine(stmt);
        const visited = ts.visitNode(stmt, visitNode) as ts.Statement;

        if (ts.isReturnStatement(visited)) {
          const retExpr = visited.expression ?? f.createIdentifier('undefined');
          const tempId = f.createIdentifier('__vx_ret');
          out.push(makeCall('__vx_line', [f.createNumericLiteral(line)]));
          out.push(
            f.createVariableStatement(
              undefined,
              f.createVariableDeclarationList(
                [f.createVariableDeclaration(tempId, undefined, undefined, retExpr)],
                ts.NodeFlags.Const
              )
            )
          );
          out.push(
            makeCall('__vx_return', [f.createNumericLiteral(line), tempId])
          );
          out.push(f.createReturnStatement(tempId));
          continue;
        }

        if (!ts.isFunctionDeclaration(visited)) {
          out.push(makeCall('__vx_line', [f.createNumericLiteral(line)]));
        }
        out.push(visited);

        if (ts.isVariableStatement(visited)) {
          for (const decl of visited.declarationList.declarations) {
            if (ts.isIdentifier(decl.name) && decl.initializer && !decl.name.text.startsWith('__vx_')) {
              out.push(
                makeCall('__vx_var', [
                  f.createNumericLiteral(line),
                  f.createStringLiteral(decl.name.text),
                  f.createIdentifier(decl.name.text),
                ])
              );
            }
          }
        } else if (ts.isExpressionStatement(visited)) {
          const ident = extractAssignedRootIdentifier(visited.expression);
          if (ident && !ident.startsWith('__vx_')) {
            out.push(
              makeCall('__vx_var', [
                f.createNumericLiteral(line),
                f.createStringLiteral(ident),
                f.createIdentifier(ident),
              ])
            );
          }
        }
      }
      return out;
    };

    const wrapFunctionBody = (
      fnName: string,
      fnLine: number,
      params: readonly ts.ParameterDeclaration[],
      body: ts.Block
    ): ts.Block => {
      const paramProps: ts.PropertyAssignment[] = [];
      for (const p of params) {
        if (ts.isIdentifier(p.name)) {
          paramProps.push(
            f.createPropertyAssignment(f.createStringLiteral(p.name.text), f.createIdentifier(p.name.text))
          );
        }
      }

      const instrumentedBody = instrumentStatements(body.statements);
      const fidIdent = f.createIdentifier('__vx_fid');
      const enterDecl = f.createVariableStatement(
        undefined,
        f.createVariableDeclarationList(
          [
            f.createVariableDeclaration(
              fidIdent,
              undefined,
              undefined,
              f.createCallExpression(f.createIdentifier('__vx_enter'), undefined, [
                f.createNumericLiteral(fnLine),
                f.createStringLiteral(fnName),
                f.createObjectLiteralExpression(paramProps),
              ])
            ),
          ],
          ts.NodeFlags.Const
        )
      );

      const tryStmt = f.createTryStatement(
        f.createBlock(instrumentedBody, true),
        undefined,
        f.createBlock(
          [
            makeCall('__vx_exit', [
              f.createNumericLiteral(fnLine),
              f.createStringLiteral(fnName),
              fidIdent,
            ]),
          ],
          true
        )
      );

      return f.createBlock([enterDecl, tryStmt], true);
    };

    const visitNode: ts.Visitor = (node) => {
      if (ts.isBlock(node)) {
        return f.updateBlock(node, instrumentStatements(node.statements));
      }
      if (ts.isFunctionDeclaration(node) && node.body) {
        const fnName = node.name?.text ?? 'anonymous';
        const fnLine = getLine(node);
        return f.updateFunctionDeclaration(
          node,
          node.modifiers,
          node.asteriskToken,
          node.name,
          node.typeParameters,
          node.parameters,
          node.type,
          wrapFunctionBody(fnName, fnLine, node.parameters, node.body)
        );
      }
      if (ts.isFunctionExpression(node)) {
        const fnName = node.name?.text ?? 'anonymous';
        const fnLine = getLine(node);
        return f.updateFunctionExpression(
          node,
          node.modifiers,
          node.asteriskToken,
          node.name,
          node.typeParameters,
          node.parameters,
          node.type,
          wrapFunctionBody(fnName, fnLine, node.parameters, node.body)
        );
      }
      if (ts.isArrowFunction(node)) {
        const fnLine = getLine(node);
        const blockBody = ts.isBlock(node.body)
          ? node.body
          : f.createBlock([f.createReturnStatement(node.body)], true);
        return f.updateArrowFunction(
          node,
          node.modifiers,
          node.typeParameters,
          node.parameters,
          node.type,
          node.equalsGreaterThanToken,
          wrapFunctionBody('arrow', fnLine, node.parameters, blockBody)
        );
      }
      if (ts.isForStatement(node) || ts.isWhileStatement(node) || ts.isForOfStatement(node) || ts.isForInStatement(node)) {
        const visitedLoop = ts.visitEachChild(node, visitNode, context);
        if (ts.isForStatement(visitedLoop) && !ts.isBlock(visitedLoop.statement)) {
          return f.updateForStatement(
            visitedLoop,
            visitedLoop.initializer,
            visitedLoop.condition,
            visitedLoop.incrementor,
            f.createBlock(instrumentStatements([visitedLoop.statement]), true)
          );
        }
        if (ts.isWhileStatement(visitedLoop) && !ts.isBlock(visitedLoop.statement)) {
          return f.updateWhileStatement(
            visitedLoop,
            visitedLoop.expression,
            f.createBlock(instrumentStatements([visitedLoop.statement]), true)
          );
        }
        return visitedLoop;
      }
      return ts.visitEachChild(node, visitNode, context);
    };

    return (sourceFile) =>
      f.updateSourceFile(sourceFile, instrumentStatements(sourceFile.statements));
  };

  const result = ts.transform(sf, [transformer]);
  const printer = ts.createPrinter();
  const printed = printer.printFile(result.transformed[0]!);
  result.dispose();
  return printed;
}

self.onmessage = (event: MessageEvent<ExecutionRequest>) => {
  const req = event.data;
  const start = performance.now();
  const entry = req.files.find((f) => f.path === req.entryFile);

  if (!entry) {
    const missing: ExecutionResult = {
      executionId: req.executionId,
      language: req.language,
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

  const isTypeScript = req.language === 'typescript';
  const traceMode = req.mode === 'trace';

  let jsCode = entry.content;
  if (isTypeScript) {
    const check = ts.transpileModule(entry.content, {
      fileName: entry.path,
      reportDiagnostics: true,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.None,
        strict: true,
      },
    });
    const errors = (check.diagnostics ?? []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error
    );
    if (errors.length > 0) {
      const msg = errors
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
        .join('\n');
      const compileErr: ExecutionResult = {
        executionId: req.executionId,
        language: req.language,
        status: 'compile_error',
        stdout: '',
        stderr: msg,
        compileOutput: msg,
        exitCode: 1,
        durationMs: Math.round(performance.now() - start),
        truncatedOutput: false,
      };
      self.postMessage(compileErr);
      return;
    }
    jsCode = check.outputText;
  }

  if (traceMode) {
    try {
      const instrumented = instrumentSourceForTrace(entry.content, isTypeScript);
      if (isTypeScript) {
        jsCode = ts.transpileModule(instrumented, {
          fileName: entry.path,
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.None,
          },
        }).outputText;
      } else {
        jsCode = instrumented;
      }
    } catch {
      // Fallback to uninstrumented JS if AST transform fails on syntax edge case
    }
  }

  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];
  const maxBytes = req.limits?.maxOutputBytes ?? 65536;
  const maxTraceEvents = req.limits?.maxTraceEvents ?? 3000;
  let totalBytes = 0;
  let truncated = false;

  const events: ExecutionEvent[] = [];
  let traceTruncated = false;
  let frameSeq = 0;
  const frameStack: string[] = ['main'];
  const frameLocals = new Map<string, Map<string, SerializedValue>>();
  frameLocals.set('main', new Map());
  const objRefs = new WeakMap<object, string>();
  let refCounter = 0;

  const serializeJsValue = (
    val: unknown,
    depth = 0,
    seen = new WeakSet<object>()
  ): SerializedValue => {
    if (val === null) return { kind: 'null', type: 'null', display: 'null' };
    if (val === undefined) return { kind: 'undefined', type: 'undefined', display: 'undefined' };
    if (typeof val === 'boolean' || typeof val === 'number') {
      return { kind: 'primitive', type: typeof val, display: String(val) };
    }
    if (typeof val === 'string') {
      const clipped = val.length > 80 ? `${val.slice(0, 80)}...` : val;
      return {
        kind: 'primitive',
        type: 'string',
        display: JSON.stringify(clipped),
        truncated: val.length > 80,
      };
    }
    if (typeof val === 'function') {
      return {
        kind: 'function',
        type: 'function',
        display: `<fn ${val.name || 'anonymous'}>`,
      };
    }
    if (typeof val === 'object') {
      const obj = val as object;
      let refId = objRefs.get(obj);
      if (!refId) {
        refCounter += 1;
        refId = `js_${refCounter}`;
        objRefs.set(obj, refId);
      }
      if (seen.has(obj) || depth >= 2) {
        return {
          kind: 'reference',
          type: Array.isArray(val) ? 'Array' : 'Object',
          display: `<ref ${refId}>`,
          refId,
        };
      }
      seen.add(obj);
      if (Array.isArray(val)) {
        const elems = val.slice(0, 32).map((x) => serializeJsValue(x, depth + 1, seen));
        const disp = `[${elems.slice(0, 8).map((e) => e.display).join(', ')}${val.length > 8 ? ', ...' : ''}]`;
        return {
          kind: 'array',
          type: 'Array',
          display: disp,
          refId,
          elements: elems,
          truncated: val.length > 32,
        };
      }
      const entries: Record<string, SerializedValue> = {};
      const keys = Object.keys(val as Record<string, unknown>);
      for (const k of keys.slice(0, 24)) {
        entries[k] = serializeJsValue((val as Record<string, unknown>)[k], depth + 1, seen);
      }
      const disp = `{${Object.entries(entries)
        .slice(0, 5)
        .map(([k, v]) => `${k}: ${v.display}`)
        .join(', ')}${keys.length > 5 ? ', ...' : ''}}`;
      return {
        kind: 'object',
        type: 'Object',
        display: disp,
        refId,
        entries,
        truncated: keys.length > 24,
      };
    }
    return { kind: 'primitive', type: typeof val, display: String(val) };
  };

  const emitEvent = (
    type: ExecutionEvent['type'],
    line: number,
    frameId: string,
    data: ExecutionEvent['data']
  ) => {
    if (!traceMode) return;
    if (events.length >= maxTraceEvents) {
      traceTruncated = true;
      throw new Error(`__VX_TRACE_LIMIT_REACHED__`);
    }
    events.push({
      id: events.length,
      type,
      file: entry.path,
      line: Math.max(1, line),
      frameId,
      data,
    });
  };

  let lastLine = 1;
  const __vx_line = (line: number) => {
    lastLine = line;
    const activeFrame = frameStack[frameStack.length - 1] ?? 'main';
    emitEvent('line', line, activeFrame, {});
  };

  const __vx_enter = (line: number, name: string, argsObj: Record<string, unknown>) => {
    frameSeq += 1;
    const fid = `f${frameSeq}`;
    frameStack.push(fid);
    const map = new Map<string, SerializedValue>();
    const args: Record<string, SerializedValue> = {};
    for (const [k, v] of Object.entries(argsObj)) {
      const sv = serializeJsValue(v);
      args[k] = sv;
      map.set(k, sv);
    }
    frameLocals.set(fid, map);
    emitEvent('function_enter', line, fid, { frameName: name, args });
    return fid;
  };

  const __vx_return = (line: number, value: unknown) => {
    const activeFrame = frameStack[frameStack.length - 1] ?? 'main';
    emitEvent('return', line, activeFrame, {
      returnValue: serializeJsValue(value),
    });
  };

  const __vx_exit = (line: number, name: string, fid: string) => {
    emitEvent('function_exit', line, fid, { frameName: name });
    if (frameStack[frameStack.length - 1] === fid) {
      frameStack.pop();
    }
  };

  const __vx_var = (line: number, name: string, value: unknown) => {
    const activeFrame = frameStack[frameStack.length - 1] ?? 'main';
    let locals = frameLocals.get(activeFrame);
    if (!locals) {
      locals = new Map();
      frameLocals.set(activeFrame, locals);
    }
    const sv = serializeJsValue(value);
    const prev = locals.get(name);
    if (!prev) {
      locals.set(name, sv);
      emitEvent('var_create', line, activeFrame, { varName: name, value: sv });
    } else if (JSON.stringify(prev) !== JSON.stringify(sv)) {
      locals.set(name, sv);
      emitEvent(sv.kind === 'array' ? 'array_update' : 'var_update', line, activeFrame, {
        varName: name,
        previousValue: prev,
        value: sv,
      });
    }
  };

  const pushLine = (target: string[], line: string, isStdout: boolean) => {
    if (traceMode && isStdout) {
      const activeFrame = frameStack[frameStack.length - 1] ?? 'main';
      emitEvent('stdout', lastLine, activeFrame, { output: `${line}\n` });
    }
    if (totalBytes >= maxBytes) {
      truncated = true;
      return;
    }
    const remaining = maxBytes - totalBytes;
    const clipped = line.length > remaining ? line.slice(0, remaining) : line;
    if (clipped.length < line.length) truncated = true;
    totalBytes += clipped.length;
    target.push(clipped);
  };

  const sandboxConsole = {
    log: (...args: unknown[]) => pushLine(stdoutLines, args.map(formatArg).join(' '), true),
    info: (...args: unknown[]) => pushLine(stdoutLines, args.map(formatArg).join(' '), true),
    warn: (...args: unknown[]) => pushLine(stderrLines, args.map(formatArg).join(' '), false),
    error: (...args: unknown[]) => pushLine(stderrLines, args.map(formatArg).join(' '), false),
  };

  const stdinLines = req.stdin.replace(/\r\n/g, '\n').split('\n');
  let stdinCursor = 0;
  const readline = () => {
    if (stdinCursor >= stdinLines.length) return '';
    const line = stdinLines[stdinCursor] ?? '';
    stdinCursor += 1;
    return line;
  };

  if (traceMode) {
    emitEvent('program_start', 1, 'main', { frameName: '<module>', depth: 0 });
  }

  let status: ExecutionResult['status'] = 'ok';
  let exitCode: number | null = 0;

  try {
    const fn = new Function(
      'console',
      'readline',
      'input',
      '__vx_line',
      '__vx_enter',
      '__vx_exit',
      '__vx_return',
      '__vx_var',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'importScripts',
      `"use strict";\n${jsCode}`
    );

    fn(
      sandboxConsole,
      readline,
      readline,
      __vx_line,
      __vx_enter,
      __vx_exit,
      __vx_return,
      __vx_var,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );

    if (traceMode && !traceTruncated) {
      events.push({
        id: events.length,
        type: 'program_end',
        file: entry.path,
        line: lastLine,
        frameId: 'main',
        data: {},
      });
    }
  } catch (err) {
    const errText = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    if (!errText.includes('__VX_TRACE_LIMIT_REACHED__')) {
      status = 'runtime_error';
      exitCode = 1;
      stderrLines.push(errText);
      if (traceMode && !traceTruncated) {
        events.push({
          id: events.length,
          type: 'exception',
          file: entry.path,
          line: lastLine,
          frameId: frameStack[frameStack.length - 1] ?? 'main',
          data: {
            errorType: err instanceof Error ? err.name : 'Error',
            message: errText,
          },
        });
      }
    }
  }

  const durationMs = Math.round(performance.now() - start);
  let trace: ExecutionTrace | undefined;
  if (traceMode) {
    trace = {
      version: '1.0',
      executionId: req.executionId,
      language: req.language,
      entryFile: entry.path,
      metadata: {
        runtimeName: isTypeScript ? 'typescript-worker' : 'js-worker',
        runtimeVersion: ts.version,
        durationMs,
        totalEvents: events.length,
        truncated: traceTruncated,
        ...(traceTruncated ? { truncationReason: 'max_events' as const } : {}),
      },
      coverage: {
        lineExecution: true,
        variables: true,
        callStack: true,
        heapModel: 'educational-references',
        pointers: false,
        recursion: true,
        limitations: [
          'Object references (js_<id>) show educational reference identity rather than V8 heap addresses.',
          'Closures and async callbacks after top-level return are not traced.',
        ],
      },
      events,
    };
  }

  const result: ExecutionResult = {
    executionId: req.executionId,
    language: req.language,
    status,
    stdout: stdoutLines.join('\n'),
    stderr: stderrLines.join('\n'),
    exitCode,
    durationMs,
    truncatedOutput: truncated,
    ...(trace ? { trace } : {}),
  };
  self.postMessage(result);
};
