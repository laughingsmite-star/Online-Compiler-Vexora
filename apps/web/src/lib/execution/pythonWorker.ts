import type { ExecutionRequest, ExecutionResult, ExecutionTrace } from '@vexora/shared';

interface PyodideLike {
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (key: string, value: unknown) => void;
  };
}

let pyodidePromise: Promise<PyodideLike> | null = null;

async function getPyodide(): Promise<PyodideLike> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      const cdnUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.mjs';
      const mod = (await import(/* @vite-ignore */ cdnUrl)) as {
        loadPyodide: (opts: { indexURL: string }) => Promise<PyodideLike>;
      };
      return mod.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
      });
    })();
  }
  return pyodidePromise;
}

self.onmessage = async (event: MessageEvent<ExecutionRequest>) => {
  const req = event.data;
  const start = performance.now();
  const entry = req.files.find((f) => f.path === req.entryFile);

  if (!entry) {
    const missing: ExecutionResult = {
      executionId: req.executionId,
      language: 'python',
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

  try {
    const pyodide = await getPyodide();
    const maxTraceEvents = req.limits?.maxTraceEvents ?? 3000;
    pyodide.globals.set('__vx_code', entry.content);
    pyodide.globals.set('__vx_stdin', req.stdin);
    pyodide.globals.set('__vx_filename', entry.path);
    pyodide.globals.set('__vx_trace_mode', req.mode === 'trace');
    pyodide.globals.set('__vx_max_events', maxTraceEvents);

    const runnerScript = `
import io, sys, json, traceback

_vx_out = io.StringIO()
_vx_err = io.StringIO()
_old_in, _old_out, _old_err = sys.stdin, sys.stdout, sys.stderr
sys.stdin = io.StringIO(__vx_stdin)
sys.stdout = _vx_out
sys.stderr = _vx_err

_vx_events = []
_vx_truncated = False
_vx_frame_ids = {}
_vx_frame_counter = [0]
_vx_prev_locals = {}
_vx_last_out_len = [0]

def _vx_serialize(val, depth=0, seen=None):
    if seen is None:
        seen = set()
    if val is None:
        return {"kind": "null", "type": "NoneType", "display": "None"}
    if isinstance(val, bool):
        return {"kind": "primitive", "type": "bool", "display": repr(val)}
    if isinstance(val, (int, float)):
        return {"kind": "primitive", "type": type(val).__name__, "display": repr(val)}
    if isinstance(val, str):
        disp = repr(val[:80] + ("..." if len(val) > 80 else ""))
        return {"kind": "primitive", "type": "str", "display": disp, "truncated": len(val) > 80}
    if callable(val):
        return {"kind": "function", "type": type(val).__name__, "display": f"<fn {getattr(val, '__name__', 'lambda')}>"}

    obj_id = id(val)
    ref_id = f"py_{obj_id}"
    if obj_id in seen or depth >= 2:
        return {"kind": "reference", "type": type(val).__name__, "display": f"<{type(val).__name__}@{hex(obj_id)}>", "refId": ref_id, "address": hex(obj_id)}

    seen = seen | {obj_id}
    if isinstance(val, (list, tuple, set)):
        seq = list(val)
        elems = [_vx_serialize(x, depth + 1, seen) for x in seq[:32]]
        disp = "[" + ", ".join(e["display"] for e in elems[:8]) + (", ..." if len(seq) > 8 else "") + "]"
        return {
            "kind": "array",
            "type": type(val).__name__,
            "display": disp,
            "refId": ref_id,
            "address": hex(obj_id),
            "elements": elems,
            "truncated": len(seq) > 32,
        }
    if isinstance(val, dict):
        entries = {}
        items = list(val.items())
        for k, v in items[:24]:
            entries[str(k)] = _vx_serialize(v, depth + 1, seen)
        disp = "{" + ", ".join(f"{k}: {v['display']}" for k, v in list(entries.items())[:5]) + (", ..." if len(items) > 5 else "") + "}"
        return {
            "kind": "object",
            "type": "dict",
            "display": disp,
            "refId": ref_id,
            "address": hex(obj_id),
            "entries": entries,
            "truncated": len(items) > 24,
        }
    return {"kind": "object", "type": type(val).__name__, "display": repr(val)[:80], "refId": ref_id, "address": hex(obj_id)}

def _vx_emit(ev_type, line, frame_id, data):
    global _vx_truncated
    if len(_vx_events) >= __vx_max_events:
        _vx_truncated = True
        return False
    _vx_events.append({
        "id": len(_vx_events),
        "type": ev_type,
        "file": __vx_filename,
        "line": max(1, int(line)),
        "frameId": frame_id,
        "data": data,
    })
    return True

def _vx_flush_stdout(line, frame_id):
    cur = _vx_out.getvalue()
    if len(cur) > _vx_last_out_len[0]:
        chunk = cur[_vx_last_out_len[0]:]
        _vx_last_out_len[0] = len(cur)
        _vx_emit("stdout", line, frame_id, {"output": chunk})

def _vx_tracer(frame, event, arg):
    if frame.f_code.co_filename != __vx_filename:
        return None
    if len(_vx_events) >= __vx_max_events:
        return None

    fid_key = id(frame)
    if fid_key not in _vx_frame_ids:
        _vx_frame_counter[0] += 1
        _vx_frame_ids[fid_key] = f"f{_vx_frame_counter[0]}"
        _vx_prev_locals[fid_key] = {}
    frame_id = _vx_frame_ids[fid_key]
    fn_name = frame.f_code.co_name

    if event == "call":
        if fn_name != "<module>":
            args_map = {}
            for k, v in list(frame.f_locals.items()):
                if not k.startswith("__"):
                    args_map[k] = _vx_serialize(v)
                    _vx_prev_locals[fid_key][k] = args_map[k]
            _vx_emit("function_enter", frame.f_lineno, frame_id, {"frameName": fn_name, "args": args_map})
        return _vx_tracer

    if event == "line":
        _vx_flush_stdout(frame.f_lineno, frame_id)
        _vx_emit("line", frame.f_lineno, frame_id, {"frameName": fn_name})
        prev = _vx_prev_locals.get(fid_key, {})
        for k, v in list(frame.f_locals.items()):
            if k.startswith("__") or callable(v) or type(v).__name__ == "module":
                continue
            sv = _vx_serialize(v)
            if k not in prev:
                _vx_emit("var_create", frame.f_lineno, frame_id, {"varName": k, "value": sv})
                prev[k] = sv
            elif prev[k] != sv:
                ev_t = "array_update" if sv.get("kind") == "array" else "var_update"
                _vx_emit(ev_t, frame.f_lineno, frame_id, {"varName": k, "previousValue": prev[k], "value": sv})
                prev[k] = sv
        return _vx_tracer

    if event == "return":
        _vx_flush_stdout(frame.f_lineno, frame_id)
        if fn_name != "<module>":
            _vx_emit("return", frame.f_lineno, frame_id, {"frameName": fn_name, "returnValue": _vx_serialize(arg)})
            _vx_emit("function_exit", frame.f_lineno, frame_id, {"frameName": fn_name})
        return _vx_tracer

    if event == "exception":
        exc_type, exc_val, _ = arg
        _vx_emit("exception", frame.f_lineno, frame_id, {"errorType": exc_type.__name__, "message": str(exc_val)})
        return _vx_tracer

    return _vx_tracer

_vx_exit = 0
try:
    _ns = {"__name__": "__main__", "__file__": __vx_filename}
    _compiled = compile(__vx_code, __vx_filename, "exec")
    if __vx_trace_mode:
        _vx_emit("program_start", 1, "main", {"frameName": "<module>", "depth": 0})
        sys.settrace(_vx_tracer)
    exec(_compiled, _ns, _ns)
    if __vx_trace_mode:
        sys.settrace(None)
        _vx_flush_stdout(1, "main")
        _vx_emit("program_end", 1, "main", {})
except SystemExit as e:
    sys.settrace(None)
    _vx_exit = e.code if isinstance(e.code, int) else 0
except BaseException:
    sys.settrace(None)
    _vx_exit = 1
    traceback.print_exc(file=_vx_err)
finally:
    sys.settrace(None)
    sys.stdin, sys.stdout, sys.stderr = _old_in, _old_out, _old_err

(_vx_out.getvalue(), _vx_err.getvalue(), _vx_exit, json.dumps(_vx_events) if __vx_trace_mode else "[]", _vx_truncated)
`;

    const rawTuple = (await pyodide.runPythonAsync(runnerScript)) as {
      toJs?: () => [string, string, number, string, boolean];
    };
    const [stdout, stderr, exitCode, eventsJson, traceTruncated] = rawTuple.toJs
      ? rawTuple.toJs()
      : ['', '', 0, '[]', false];

    const durationMs = Math.round(performance.now() - start);
    let trace: ExecutionTrace | undefined;
    if (req.mode === 'trace') {
      const events = JSON.parse(eventsJson) as ExecutionTrace['events'];
      trace = {
        version: '1.0',
        executionId: req.executionId,
        language: 'python',
        entryFile: entry.path,
        metadata: {
          runtimeName: 'pyodide',
          runtimeVersion: '0.27.5',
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
            'Object reference IDs (py_<id>) represent educational Python object identities, not physical RAM addresses.',
            'Standard library internal frames are excluded from the trace.',
          ],
        },
        events,
      };
    }

    const maxBytes = req.limits?.maxOutputBytes ?? 65536;
    const truncated = stdout.length > maxBytes || stderr.length > maxBytes;
    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'python',
      status: exitCode === 0 ? 'ok' : 'runtime_error',
      stdout: stdout.slice(0, maxBytes),
      stderr: stderr.slice(0, maxBytes),
      exitCode,
      durationMs,
      truncatedOutput: truncated,
      ...(trace ? { trace } : {}),
    };
    self.postMessage(result);
  } catch (err) {
    const result: ExecutionResult = {
      executionId: req.executionId,
      language: 'python',
      status: 'runtime_error',
      stdout: '',
      stderr:
        err instanceof Error
          ? `Python runtime failed to load or execute: ${err.message}`
          : 'Python runtime error',
      exitCode: 1,
      durationMs: Math.round(performance.now() - start),
      truncatedOutput: false,
    };
    self.postMessage(result);
  }
};
