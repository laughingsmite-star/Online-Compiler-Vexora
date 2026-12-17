import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  closeTab,
  createDefaultWorkspace,
  createFileNode,
  createFolderNode,
  deleteNode,
  duplicateFileNode,
  renameNode,
  updateFileContent,
} from '../src/lib/workspaceStore';
import { buildProjectZipBytes } from '../src/lib/fileExport';

describe('Workspace Store & ZIP Export', () => {
  it('supports file/folder creation, rename, duplicate, and delete', () => {
    let ws = createDefaultWorkspace();
    ws = createFolderNode(ws, 'algorithms/sorting');
    ws = createFileNode(ws, 'algorithms/sorting/quick.py', 'python', 'print("quick")');

    expect(ws.activeFilePath).toBe('algorithms/sorting/quick.py');
    expect(ws.nodes.some((n) => n.path === 'algorithms/sorting' && n.kind === 'folder')).toBe(
      true
    );

    ws = duplicateFileNode(ws, 'algorithms/sorting/quick.py');
    expect(ws.activeFilePath).toBe('algorithms/sorting/quick_copy.py');

    ws = renameNode(ws, 'algorithms/sorting/quick_copy.py', 'algorithms/sorting/heap.py');
    expect(ws.activeFilePath).toBe('algorithms/sorting/heap.py');

    ws = updateFileContent(ws, 'algorithms/sorting/heap.py', 'print("heap")');
    ws = closeTab(ws, 'algorithms/sorting/heap.py');
    expect(ws.openTabPaths).not.toContain('algorithms/sorting/heap.py');

    ws = deleteNode(ws, 'algorithms');
    expect(ws.nodes.some((n) => n.path.startsWith('algorithms'))).toBe(false);
  });

  it('builds a valid ZIP preserving folder structure, filenames, and contents', async () => {
    let ws = createDefaultWorkspace();
    ws = createFileNode(ws, 'nested/hello.cpp', 'cpp', '#include <iostream>\nint main(){return 0;}');

    const bytes = await buildProjectZipBytes(ws);
    const loaded = await JSZip.loadAsync(bytes);

    expect(loaded.file('src/main.py')).not.toBeNull();
    expect(loaded.file('nested/hello.cpp')).not.toBeNull();
    const cppText = await loaded.file('nested/hello.cpp')!.async('string');
    expect(cppText).toContain('int main(){return 0;}');
  });
});
