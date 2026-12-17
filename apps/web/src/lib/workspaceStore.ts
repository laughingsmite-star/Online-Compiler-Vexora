import {
  ALL_LANGUAGES,
  detectLanguageFromFilename,
  getLanguageDefinition,
  sanitizeArchivePath,
  type LanguageId,
} from '@vexora/shared';

export interface WorkspaceNode {
  id: string;
  path: string;
  name: string;
  kind: 'file' | 'folder';
  language?: LanguageId;
  content?: string;
  updatedAt: number;
}

export interface WorkspaceState {
  projectId: string;
  projectName: string;
  nodes: WorkspaceNode[];
  openTabPaths: string[];
  activeFilePath: string | null;
}

const DB_NAME = 'vexora_ide_v1';
const STORE_NAME = 'workspaces';
const FALLBACK_KEY = 'vexora.workspace.fallback.v1';

export function createDefaultWorkspace(): WorkspaceState {
  const now = Date.now();
  const py = getLanguageDefinition('python');
  const js = getLanguageDefinition('javascript');
  const sql = getLanguageDefinition('sql');

  const nodes: WorkspaceNode[] = [
    {
      id: 'folder-src',
      path: 'src',
      name: 'src',
      kind: 'folder',
      updatedAt: now,
    },
    {
      id: 'file-main-py',
      path: 'src/main.py',
      name: 'main.py',
      kind: 'file',
      language: 'python',
      content: py.starterTemplate,
      updatedAt: now,
    },
    {
      id: 'file-merge-js',
      path: 'src/merge_sort.js',
      name: 'merge_sort.js',
      kind: 'file',
      language: 'javascript',
      content: js.starterTemplate,
      updatedAt: now,
    },
    {
      id: 'file-query-sql',
      path: 'query.sql',
      name: 'query.sql',
      kind: 'file',
      language: 'sql',
      content: sql.starterTemplate,
      updatedAt: now,
    },
  ];

  return {
    projectId: 'local-default',
    projectName: 'vexora-starter',
    nodes,
    openTabPaths: ['src/main.py', 'src/merge_sort.js'],
    activeFilePath: 'src/main.py',
  };
}

export async function loadWorkspace(): Promise<WorkspaceState> {
  if (typeof window === 'undefined') return createDefaultWorkspace();

  if ('indexedDB' in window) {
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('active');
      const result = await new Promise<WorkspaceState | undefined>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result as WorkspaceState | undefined);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (result && Array.isArray(result.nodes) && result.nodes.length > 0) {
        return result;
      }
    } catch {
      // Fall back to localStorage below
    }
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse error
  }

  return createDefaultWorkspace();
}

export async function saveWorkspace(state: WorkspaceState): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota error
  }
  if ('indexedDB' in window) {
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, 'active');
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // localStorage fallback already updated
    }
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function ensureParentFolders(nodes: WorkspaceNode[], cleanPath: string): WorkspaceNode[] {
  const parts = cleanPath.split('/');
  if (parts.length <= 1) return nodes;
  const next = [...nodes];
  const now = Date.now();
  for (let i = 1; i < parts.length; i++) {
    const folderPath = parts.slice(0, i).join('/');
    if (!next.some((n) => n.path === folderPath)) {
      next.push({
        id: `folder-${folderPath}-${now}`,
        path: folderPath,
        name: parts[i - 1] ?? folderPath,
        kind: 'folder',
        updatedAt: now,
      });
    }
  }
  return next;
}

export function createFileNode(
  state: WorkspaceState,
  rawPath: string,
  languageOverride?: LanguageId,
  initialContent?: string
): WorkspaceState {
  const cleanPath = sanitizeArchivePath(rawPath);
  if (state.nodes.some((n) => n.path === cleanPath)) {
    throw new Error(`A file or folder already exists at "${cleanPath}".`);
  }

  const language = languageOverride ?? detectLanguageFromFilename(cleanPath);
  const def = getLanguageDefinition(language);
  const name = cleanPath.split('/').pop() ?? cleanPath;
  const content = initialContent ?? def.starterTemplate;
  const now = Date.now();

  const withFolders = ensureParentFolders(state.nodes, cleanPath);
  const newNode: WorkspaceNode = {
    id: `file-${crypto.randomUUID?.() ?? `${now}-${Math.random()}`}`,
    path: cleanPath,
    name,
    kind: 'file',
    language,
    content,
    updatedAt: now,
  };

  return {
    ...state,
    nodes: [...withFolders, newNode],
    openTabPaths: state.openTabPaths.includes(cleanPath)
      ? state.openTabPaths
      : [...state.openTabPaths, cleanPath],
    activeFilePath: cleanPath,
  };
}

export function createFolderNode(state: WorkspaceState, rawPath: string): WorkspaceState {
  const cleanPath = sanitizeArchivePath(rawPath);
  if (state.nodes.some((n) => n.path === cleanPath)) {
    throw new Error(`A file or folder already exists at "${cleanPath}".`);
  }
  const withParents = ensureParentFolders(state.nodes, `${cleanPath}/placeholder`);
  const name = cleanPath.split('/').pop() ?? cleanPath;
  const hasFolder = withParents.some((n) => n.path === cleanPath);
  const nodes = hasFolder
    ? withParents
    : [
        ...withParents,
        {
          id: `folder-${cleanPath}-${Date.now()}`,
          path: cleanPath,
          name,
          kind: 'folder' as const,
          updatedAt: Date.now(),
        },
      ];
  return { ...state, nodes };
}

export function renameNode(
  state: WorkspaceState,
  oldPath: string,
  rawNewPath: string
): WorkspaceState {
  const newPath = sanitizeArchivePath(rawNewPath);
  if (oldPath === newPath) return state;
  if (state.nodes.some((n) => n.path === newPath)) {
    throw new Error(`Target path "${newPath}" already exists.`);
  }
  const target = state.nodes.find((n) => n.path === oldPath);
  if (!target) throw new Error(`Path "${oldPath}" not found.`);

  const prefix = `${oldPath}/`;
  const now = Date.now();
  const updatedNodes = state.nodes.map((node) => {
    if (node.path === oldPath) {
      const name = newPath.split('/').pop() ?? newPath;
      return {
        ...node,
        path: newPath,
        name,
        language: node.kind === 'file' ? detectLanguageFromFilename(newPath) : undefined,
        updatedAt: now,
      };
    }
    if (target.kind === 'folder' && node.path.startsWith(prefix)) {
      const relocated = `${newPath}/${node.path.slice(prefix.length)}`;
      return { ...node, path: relocated, updatedAt: now };
    }
    return node;
  });

  const remap = (p: string) =>
    p === oldPath
      ? newPath
      : target.kind === 'folder' && p.startsWith(prefix)
        ? `${newPath}/${p.slice(prefix.length)}`
        : p;

  return {
    ...state,
    nodes: ensureParentFolders(updatedNodes, newPath),
    openTabPaths: state.openTabPaths.map(remap),
    activeFilePath: state.activeFilePath ? remap(state.activeFilePath) : null,
  };
}

export function duplicateFileNode(state: WorkspaceState, filePath: string): WorkspaceState {
  const src = state.nodes.find((n) => n.path === filePath && n.kind === 'file');
  if (!src) throw new Error(`File "${filePath}" not found.`);

  const dotIdx = filePath.lastIndexOf('.');
  const base = dotIdx === -1 ? filePath : filePath.slice(0, dotIdx);
  const ext = dotIdx === -1 ? '' : filePath.slice(dotIdx);

  let copyIdx = 1;
  let candidate = `${base}_copy${ext}`;
  while (state.nodes.some((n) => n.path === candidate)) {
    copyIdx += 1;
    candidate = `${base}_copy${copyIdx}${ext}`;
  }

  return createFileNode(state, candidate, src.language, src.content ?? '');
}

export function deleteNode(state: WorkspaceState, targetPath: string): WorkspaceState {
  const prefix = `${targetPath}/`;
  const nodes = state.nodes.filter((n) => n.path !== targetPath && !n.path.startsWith(prefix));
  const openTabPaths = state.openTabPaths.filter(
    (p) => p !== targetPath && !p.startsWith(prefix)
  );
  let activeFilePath = state.activeFilePath;
  if (activeFilePath === targetPath || activeFilePath?.startsWith(prefix)) {
    activeFilePath = openTabPaths[0] ?? nodes.find((n) => n.kind === 'file')?.path ?? null;
  }
  return { ...state, nodes, openTabPaths, activeFilePath };
}

export function updateFileContent(
  state: WorkspaceState,
  filePath: string,
  content: string
): WorkspaceState {
  const now = Date.now();
  return {
    ...state,
    nodes: state.nodes.map((n) =>
      n.path === filePath && n.kind === 'file' ? { ...n, content, updatedAt: now } : n
    ),
  };
}

export function updateFileLanguage(
  state: WorkspaceState,
  filePath: string,
  language: LanguageId
): WorkspaceState {
  return {
    ...state,
    nodes: state.nodes.map((n) =>
      n.path === filePath && n.kind === 'file' ? { ...n, language, updatedAt: Date.now() } : n
    ),
  };
}

export function openTab(state: WorkspaceState, filePath: string): WorkspaceState {
  const exists = state.nodes.some((n) => n.path === filePath && n.kind === 'file');
  if (!exists) return state;
  return {
    ...state,
    openTabPaths: state.openTabPaths.includes(filePath)
      ? state.openTabPaths
      : [...state.openTabPaths, filePath],
    activeFilePath: filePath,
  };
}

export function closeTab(state: WorkspaceState, filePath: string): WorkspaceState {
  const openTabPaths = state.openTabPaths.filter((p) => p !== filePath);
  const activeFilePath =
    state.activeFilePath === filePath
      ? (openTabPaths[openTabPaths.length - 1] ?? null)
      : state.activeFilePath;
  return { ...state, openTabPaths, activeFilePath };
}

export function getSortedTreeNodes(nodes: WorkspaceNode[]): WorkspaceNode[] {
  return [...nodes].sort((a, b) => {
    const aDepth = a.path.split('/').length;
    const bDepth = b.path.split('/').length;
    if (a.kind !== b.kind) {
      const aParent = a.path.split('/').slice(0, -1).join('/');
      const bParent = b.path.split('/').slice(0, -1).join('/');
      if (aParent === bParent) return a.kind === 'folder' ? -1 : 1;
    }
    if (aDepth === bDepth) return a.path.localeCompare(b.path);
    return a.path.localeCompare(b.path);
  });
}

export function getLanguageOptions() {
  return ALL_LANGUAGES;
}
