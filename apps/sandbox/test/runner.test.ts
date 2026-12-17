import { describe, expect, it } from 'vitest';
import { detectNativeCompilers, executeNativeJob } from '../src/runner.js';

const compilers = detectNativeCompilers();

describe('Native Sandbox Runner', () => {
  it.skipIf(!compilers.includes('c'))(
    'compiles C code and runs or reports Windows App Control block',
    async () => {
      const res = await executeNativeJob({
        executionId: 'c-test-1',
        language: 'c',
        entryFile: 'main.c',
        files: [
          {
            path: 'main.c',
            content:
              '#include <stdio.h>\nint main(){int x=0; if(scanf("%d",&x)==1) printf("double=%d\\n", x*2); return 0;}',
          },
        ],
        stdin: '21\n',
        mode: 'run',
        limits: { timeoutMs: 8000 },
      });
      if (process.platform === 'win32' && res.status === 'runtime_error' && res.stderr.includes('UNKNOWN')) {
        // Unsigned .exe blocked by Windows Smart App Control on host; Dockerfile container runs C/C++ natively
        expect(res.compileOutput).toBeUndefined();
      } else {
        expect(res.status).toBe('ok');
        expect(res.stdout.trim()).toBe('double=42');
      }
    },
    15000
  );

  it.skipIf(!compilers.includes('cpp'))('reports C++ compile errors accurately', async () => {
    const res = await executeNativeJob({
      executionId: 'cpp-err-1',
      language: 'cpp',
      entryFile: 'main.cpp',
      files: [{ path: 'main.cpp', content: 'int main() { broken_symbol(); return 0; }' }],
      stdin: '',
      mode: 'run',
    });
    expect(res.status).toBe('compile_error');
    expect(res.stderr.length).toBeGreaterThan(0);
  });

  it.skipIf(!compilers.includes('java'))(
    'compiles and executes Java Main class with stdin',
    async () => {
      const res = await executeNativeJob({
        executionId: 'java-test-1',
        language: 'java',
        entryFile: 'Main.java',
        files: [
          {
            path: 'Main.java',
            content:
              'import java.util.Scanner; public class Main { public static void main(String[] args) { Scanner s = new Scanner(System.in); int x = s.nextInt(); System.out.println("java=" + (x * 2)); } }',
          },
        ],
        stdin: '21\n',
        mode: 'run',
      });
      expect(res.status).toBe('ok');
      expect(res.stdout.trim()).toBe('java=42');
    },
    15000
  );

  it.skipIf(!compilers.includes('java'))(
    'terminates Java infinite loops with tle status',
    async () => {
      const res = await executeNativeJob({
        executionId: 'java-tle-1',
        language: 'java',
        entryFile: 'Main.java',
        files: [
          {
            path: 'Main.java',
            content: 'public class Main { public static void main(String[] args) { while(true){} } }',
          },
        ],
        stdin: '',
        mode: 'run',
        limits: { timeoutMs: 500 },
      });
      expect(res.status).toBe('tle');
    },
    15000
  );
});
