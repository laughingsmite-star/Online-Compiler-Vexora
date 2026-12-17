import JSZip from 'jszip';
import { sanitizeArchivePath } from '@vexora/shared';
import type { WorkspaceState } from './workspaceStore';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSingleFile(filename: string, content: string): void {
  const safeName = sanitizeArchivePath(filename).split('/').pop() ?? 'source.txt';
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, safeName);
}

export function downloadAllFilesIndividually(workspace: WorkspaceState): number {
  const files = workspace.nodes.filter((n) => n.kind === 'file');
  for (const file of files) {
    downloadSingleFile(file.name, file.content ?? '');
  }
  return files.length;
}

export async function buildProjectZipBytes(workspace: WorkspaceState): Promise<Uint8Array> {
  const zip = new JSZip();

  for (const node of workspace.nodes) {
    const cleanPath = sanitizeArchivePath(node.path);
    if (node.kind === 'folder') {
      zip.folder(cleanPath);
    } else {
      zip.file(cleanPath, node.content ?? '');
    }
  }

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function buildProjectZipBlob(workspace: WorkspaceState): Promise<Blob> {
  const bytes = await buildProjectZipBytes(workspace);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'application/zip' });
}

export async function downloadProjectZip(workspace: WorkspaceState): Promise<string> {
  const blob = await buildProjectZipBlob(workspace);
  const safeProjectName = workspace.projectName.replace(/[^a-zA-Z0-9_-]/g, '-') || 'vexora-project';
  const zipFilename = `${safeProjectName}.zip`;
  triggerBlobDownload(blob, zipFilename);
  return zipFilename;
}

export function exportProjectJsonBundle(workspace: WorkspaceState): string {
  const payload = {
    schema: 'vexora-project/v1',
    exportedAt: new Date().toISOString(),
    projectName: workspace.projectName,
    files: workspace.nodes
      .filter((n) => n.kind === 'file')
      .map((n) => ({
        path: sanitizeArchivePath(n.path),
        language: n.language ?? 'python',
        content: n.content ?? '',
      })),
  };
  const safeProjectName = workspace.projectName.replace(/[^a-zA-Z0-9_-]/g, '-') || 'vexora-project';
  const filename = `${safeProjectName}.vexora.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}
