import React, { useEffect, useMemo, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileCode2,
  FilePlus,
  Folder,
  FolderPlus,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pencil,
  Play,
  Plus,
  Search,
  Terminal,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  ALL_LANGUAGES,
  getLanguageDefinition,
  sanitizeArchivePath,
  validateExecutionTrace,
  type ExecutionResult,
  type ExecutionTrace,
  type LanguageId,
  type SandboxHealthStatus,
} from '@vexora/shared';
import {
  checkSandboxHealth,
  executeCode,
  HAS_CONFIGURED_API,
} from '@/lib/execution/executionManager';
import { buildSandboxedHtmlPreview } from '@/lib/execution/htmlPreview';
import { recordGuestContribution } from '@/lib/guestActivity';
import { buildTraceTimeline, getFrameStateAt } from '@/lib/visualizer/traceReducer';
import { TimelineControls } from '@/components/visualizer/TimelineControls';
import {
  CallStackView,
  DataStructureView,
  MemoryExplorerView,
  RecursionTreeView,
  VariableInspectorView,
} from '@/components/visualizer/VisualizerPanels';
import { AiAssistantPanel } from '@/components/ide/AiAssistantPanel';
import {
  closeTab,
  createDefaultWorkspace,
  createFileNode,
  createFolderNode,
  deleteNode,
  duplicateFileNode,
  getSortedTreeNodes,
  loadWorkspace,
  openTab,
  renameNode,
  saveWorkspace,
  updateFileContent,
  updateFileLanguage,
  type WorkspaceNode,
  type WorkspaceState,
} from '@/lib/workspaceStore';
import {
  downloadAllFilesIndividually,
  downloadProjectZip,
  downloadSingleFile,
  exportProjectJsonBundle,
} from '@/lib/fileExport';
import { useTheme } from '@/context/ThemeContext';
import { Badge, Button, ModalDialog } from '@/components/ui/Primitives';
import { PageMeta } from '@/components/seo/PageMeta';
import { configureMonacoLocal } from '@/lib/monacoSetup';
import { cn } from '@/lib/cn';

configureMonacoLocal();

type BottomTab = 'stdin' | 'stdout' | 'stderr' | 'status';
type RightTab = 'inspector' | 'stack' | 'visualizer' | 'preview' | 'ai';

export function PlaygroundPage() {
  const { resolvedTheme } = useTheme();
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createDefaultWorkspace());
  const [loaded, setLoaded] = useState(false);

  // Layout panels
  const [showLeft, setShowLeft] = useState(true);
  const [showBottom, setShowBottom] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [distractionFree, setDistractionFree] = useState(false);
  const [leftWidth, setLeftWidth] = useState(250);
  const [rightWidth, setRightWidth] = useState(340);
  const [bottomHeight, setBottomHeight] = useState(190);

  // Editor preferences
  const [fontSize, setFontSize] = useState(14);
  const [minimap, setMinimap] = useState(true);
  const [editorTheme, setEditorTheme] = useState<'auto' | 'vs-dark' | 'vs'>('auto');
  const [monacoReady, setMonacoReady] = useState(false);
  const [selectedEditorText, setSelectedEditorText] = useState('');
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);

  // Explorer state
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());
  const [bottomTab, setBottomTab] = useState<BottomTab>('stdout');
  const [rightTab, setRightTab] = useState<RightTab>('inspector');
  const [stdinValue, setStdinValue] = useState('');
  const [statusMessage, setStatusMessage] = useState<string>('Workspace ready (local autosave active).');
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

  // Execution state
  const [isRunning, setIsRunning] = useState(false);
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [htmlPreviewDoc, setHtmlPreviewDoc] = useState<string | null>(null);
  const [sandboxHealth, setSandboxHealth] = useState<SandboxHealthStatus | null>(null);

  // Trace & visualizer state
  const [trace, setTrace] = useState<ExecutionTrace | null>(null);
  const [traceStep, setTraceStep] = useState(0);
  const [tracePlaying, setTracePlaying] = useState(false);
  const [traceSpeed, setTraceSpeed] = useState(1);
  const decorationsRef = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);

  // Modal dialogs
  const [modalMode, setModalMode] = useState<
    | null
    | { type: 'new-file'; parentPath: string }
    | { type: 'new-folder'; parentPath: string }
    | { type: 'rename'; target: WorkspaceNode }
    | { type: 'delete'; target: WorkspaceNode }
  >(null);
  const [modalInput, setModalInput] = useState('');
  const [modalLanguage, setModalLanguage] = useState<LanguageId>('python');
  const [modalError, setModalError] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadWorkspace().then((ws) => {
      if (active) {
        setWorkspace(ws);
        setLoaded(true);
      }
    });
    if (HAS_CONFIGURED_API) {
      checkSandboxHealth().then((health) => {
        if (active) setSandboxHealth(health);
      });
    } else {
      setSandboxHealth({
        online: false,
        languages: [],
        mode: 'unconfigured',
        message: 'Native sandbox API not configured (set VITE_API_URL or run apps/api + apps/sandbox).',
        checkedAt: Date.now(),
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const handle = window.setTimeout(() => {
      void saveWorkspace(workspace);
    }, 200);
    return () => window.clearTimeout(handle);
  }, [workspace, loaded]);

  const activeFile = useMemo(
    () =>
      workspace.nodes.find(
        (n) => n.kind === 'file' && n.path === workspace.activeFilePath
      ) ?? null,
    [workspace.nodes, workspace.activeFilePath]
  );

  const activeLangDef = useMemo(
    () => getLanguageDefinition(activeFile?.language ?? 'python'),
    [activeFile?.language]
  );

  const treeNodes = useMemo(() => {
    const sorted = getSortedTreeNodes(workspace.nodes);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((n) => n.path.toLowerCase().includes(q));
  }, [workspace.nodes, searchQuery]);

  const resolvedMonacoTheme =
    editorTheme === 'auto' ? (resolvedTheme === 'dark' ? 'vs-dark' : 'vs') : editorTheme;

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
    setMonacoReady(true);
    editor.onDidChangeCursorSelection(() => {
      const sel = editor.getSelection();
      const model = editor.getModel();
      if (sel && model && !sel.isEmpty()) {
        setSelectedEditorText(model.getValueInRange(sel));
      } else {
        setSelectedEditorText('');
      }
    });
  };

  function toggleFolder(path: string) {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function isHiddenByCollapsedParent(path: string): boolean {
    if (searchQuery.trim()) return false;
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const ancestor = parts.slice(0, i).join('/');
      if (collapsedFolders.has(ancestor)) return true;
    }
    return false;
  }

  function openNewFileModal(parentPath = '') {
    setModalError(null);
    setModalLanguage('python');
    setModalInput(parentPath ? `${parentPath}/untitled.py` : 'untitled.py');
    setModalMode({ type: 'new-file', parentPath });
  }

  function openNewFolderModal(parentPath = '') {
    setModalError(null);
    setModalInput(parentPath ? `${parentPath}/utils` : 'utils');
    setModalMode({ type: 'new-folder', parentPath });
  }

  function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!modalMode) return;
    setModalError(null);
    try {
      if (modalMode.type === 'new-file') {
        const next = createFileNode(workspace, modalInput, modalLanguage);
        setWorkspace(next);
        setStatusMessage(`Created file "${next.activeFilePath}".`);
      } else if (modalMode.type === 'new-folder') {
        const next = createFolderNode(workspace, modalInput);
        setWorkspace(next);
        setStatusMessage(`Created folder "${modalInput}".`);
      } else if (modalMode.type === 'rename') {
        const next = renameNode(workspace, modalMode.target.path, modalInput);
        setWorkspace(next);
        setStatusMessage(`Renamed "${modalMode.target.path}" to "${modalInput}".`);
      } else if (modalMode.type === 'delete') {
        const next = deleteNode(workspace, modalMode.target.path);
        setWorkspace(next);
        setStatusMessage(`Deleted "${modalMode.target.path}".`);
      }
      setModalMode(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Operation failed.');
    }
  }

  async function handleImportFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    let nextState = workspace;
    let importedCount = 0;
    for (const file of Array.from(fileList)) {
      if (file.size > 512 * 1024) {
        setStatusMessage(`Skipped "${file.name}": exceeds 512 KB client limit.`);
        continue;
      }
      try {
        const text = await file.text();
        const relPath = sanitizeArchivePath(file.webkitRelativePath || file.name);
        if (nextState.nodes.some((n) => n.path === relPath)) {
          nextState = updateFileContent(nextState, relPath, text);
          nextState = openTab(nextState, relPath);
        } else {
          nextState = createFileNode(nextState, relPath, undefined, text);
        }
        importedCount += 1;
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : `Failed to import ${file.name}`);
      }
    }
    setWorkspace(nextState);
    if (importedCount > 0) {
      setStatusMessage(`Imported ${importedCount} file(s) into workspace.`);
    }
    e.target.value = '';
  }

  function startDragResize(
    axis: 'left' | 'right' | 'bottom',
    startEvent: React.MouseEvent
  ) {
    startEvent.preventDefault();
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const initLeft = leftWidth;
    const initRight = rightWidth;
    const initBottom = bottomHeight;

    const onMove = (moveEvent: MouseEvent) => {
      if (axis === 'left') {
        setLeftWidth(Math.min(420, Math.max(180, initLeft + (moveEvent.clientX - startX))));
      } else if (axis === 'right') {
        setRightWidth(Math.min(480, Math.max(240, initRight - (moveEvent.clientX - startX))));
      } else {
        setBottomHeight(Math.min(400, Math.max(120, initBottom - (moveEvent.clientY - startY))));
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function triggerFind() {
    editorRef.current?.getAction('actions.find')?.run();
  }

  function triggerFormat() {
    editorRef.current?.getAction('editor.action.formatDocument')?.run();
  }

  const canExecuteActive = useMemo(() => {
    if (!activeFile) return false;
    if (activeLangDef.capabilities.execute) return true;
    if (
      activeLangDef.capabilities.runtimeTarget === 'native-sandbox' &&
      sandboxHealth?.online &&
      sandboxHealth.languages.includes(activeLangDef.id)
    ) {
      return true;
    }
    return false;
  }, [activeFile, activeLangDef, sandboxHealth]);

  const traceTimeline = useMemo(() => (trace ? buildTraceTimeline(trace) : null), [trace]);
  const traceFrameState = useMemo(
    () => (traceTimeline ? getFrameStateAt(traceTimeline, traceStep) : null),
    [traceTimeline, traceStep]
  );

  useEffect(() => {
    if (!tracePlaying || !trace) return;
    const id = window.setInterval(() => {
      setTraceStep((prev) => {
        if (prev >= trace.events.length - 1) {
          setTracePlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, Math.max(120, Math.round(650 / traceSpeed)));
    return () => window.clearInterval(id);
  }, [tracePlaying, traceSpeed, trace]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !activeFile) return;
    if (!decorationsRef.current) {
      decorationsRef.current = editor.createDecorationsCollection([]);
    }
    if (traceFrameState && traceFrameState.activeFile === activeFile.path) {
      const line = traceFrameState.activeLine;
      decorationsRef.current.set([
        {
          range: {
            startLineNumber: line,
            startColumn: 1,
            endLineNumber: line,
            endColumn: 1,
          },
          options: {
            isWholeLine: true,
            className: 'vx-monaco-active-line',
          },
        },
      ]);
      editor.revealLineInCenterIfOutsideViewport(line);
    } else {
      decorationsRef.current.set([]);
    }
  }, [traceFrameState, activeFile, monacoReady]);

  async function handleRun(mode: 'run' | 'trace' = 'run') {
    if (!activeFile || !canExecuteActive || isRunning) return;
    const files = workspace.nodes
      .filter((n) => n.kind === 'file')
      .map((n) => ({ path: n.path, content: n.content ?? '' }));

    if (activeLangDef.capabilities.livePreview) {
      const doc = buildSandboxedHtmlPreview(files, activeFile.path);
      setHtmlPreviewDoc(doc);
      setShowRight(true);
      setRightTab('preview');
      setStatusMessage(`Rendered sandboxed preview for ${activeFile.name}.`);
      return;
    }

    setIsRunning(true);
    setTracePlaying(false);
    setShowBottom(true);
    setBottomTab('stdout');
    setStatusMessage(
      `${mode === 'trace' ? 'Tracing' : 'Running'} ${activeFile.name} (${activeLangDef.name})...`
    );

    const result = await executeCode({
      executionId: crypto.randomUUID?.() ?? `exec-${Date.now()}`,
      language: activeLangDef.id,
      files,
      entryFile: activeFile.path,
      stdin: stdinValue,
      mode,
    });

    setExecResult(result);
    setIsRunning(false);

    if (mode === 'trace' && result.trace) {
      const check = validateExecutionTrace(result.trace);
      if (check.valid) {
        setTrace(result.trace);
        setTraceStep(0);
        setShowRight(true);
        setRightTab('visualizer');
        recordGuestContribution('visualization', `trace:${activeFile.path}:${activeFile.content?.length ?? 0}`, 1);
      }
    } else if (mode === 'run') {
      setTrace(null);
      if (result.status === 'ok') {
        recordGuestContribution('project_update', `run:${activeFile.path}:${activeFile.content?.length ?? 0}`, 1);
      }
    }

    if (result.status === 'ok') {
      setStatusMessage(
        mode === 'trace' && result.trace
          ? `Recorded ${result.trace.metadata.totalEvents} trace events in ${result.durationMs} ms.`
          : `Completed in ${result.durationMs} ms.`
      );
      setBottomTab('stdout');
    } else {
      setStatusMessage(`Finished with status: ${result.status} (${result.durationMs} ms).`);
      if (result.stderr || result.compileOutput) {
        setBottomTab('stderr');
      }
    }
  }

  const effectiveLeft = !distractionFree && showLeft;
  const effectiveRight = !distractionFree && showRight;
  const effectiveBottom = !distractionFree && showBottom;

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] bg-[var(--vx-bg)] text-[var(--vx-text)] overflow-hidden">
      <PageMeta
        title="Online IDE — VEXORA"
        description="Multi-file Monaco IDE with 11 languages, local persistence, and zero-auth ZIP project export."
      />
      <h1 className="sr-only">VEXORA Online Programming IDE</h1>

      {/* IDE Top Toolbar */}
      <div className="px-3 py-2 border-b border-[var(--vx-border)] bg-[var(--vx-surface-1)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1" role="group" aria-label="Panel visibility">
            <Button
              size="sm"
              variant={effectiveLeft ? 'secondary' : 'ghost'}
              aria-pressed={effectiveLeft}
              aria-label="Toggle project explorer"
              onClick={() => {
                setDistractionFree(false);
                setShowLeft((v) => !v);
              }}
            >
              <PanelLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Explorer</span>
            </Button>
            <Button
              size="sm"
              variant={effectiveBottom ? 'secondary' : 'ghost'}
              aria-pressed={effectiveBottom}
              aria-label="Toggle output terminal panel"
              onClick={() => {
                setDistractionFree(false);
                setShowBottom((v) => !v);
              }}
            >
              <PanelBottom className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Console</span>
            </Button>
            <Button
              size="sm"
              variant={effectiveRight ? 'secondary' : 'ghost'}
              aria-pressed={effectiveRight}
              aria-label="Toggle inspector and visualizer panel"
              onClick={() => {
                setDistractionFree(false);
                setShowRight((v) => !v);
              }}
            >
              <PanelRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Inspector</span>
            </Button>
          </div>

          <div className="h-5 w-px bg-[var(--vx-border)] hidden sm:block" />

          {/* Active File Language Selector */}
          {activeFile && (
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--vx-text-muted)]">
              <span className="sr-only">Language</span>
              <select
                aria-label="Active file language"
                value={activeFile.language ?? 'python'}
                onChange={(e) =>
                  setWorkspace((ws) =>
                    updateFileLanguage(ws, activeFile.path, e.target.value as LanguageId)
                  )
                }
                className="bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-2 py-1 text-xs"
              >
                {ALL_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.name} ({lang.extension})
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Execution & Trace Buttons (Honest Capability Enforcement) */}
          <Button
            size="sm"
            variant="primary"
            disabled={!canExecuteActive || isRunning}
            title={
              canExecuteActive
                ? `Run ${activeLangDef.name}`
                : activeLangDef.capabilities.unavailableReason ?? 'Runtime unavailable'
            }
            onClick={() => void handleRun('run')}
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isRunning
                ? 'Running...'
                : canExecuteActive
                  ? activeLangDef.capabilities.livePreview
                    ? 'Live Preview'
                    : 'Run'
                  : 'Runtime Unavailable'}
            </span>
          </Button>

          {activeLangDef.capabilities.trace && canExecuteActive && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isRunning}
              onClick={() => void handleRun('trace')}
              title={`Trace and visualize ${activeLangDef.name} execution`}
            >
              <Eye className="w-3.5 h-3.5 text-[var(--vx-cyan)]" aria-hidden="true" />
              <span>Visualize</span>
            </Button>
          )}
        </div>

        {/* Right Toolbar Controls: Editor Controls & Download Menu */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="sm" variant="ghost" onClick={triggerFind} title="Find and Replace">
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Find</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={triggerFormat} title="Format Document">
            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Format</span>
          </Button>

          <div className="inline-flex items-center border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)]">
            <button
              type="button"
              aria-label="Decrease editor font size"
              onClick={() => setFontSize((s) => Math.max(11, s - 1))}
              className="px-2 py-1 text-xs text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
            >
              <Minus className="w-3 h-3" aria-hidden="true" />
            </button>
            <span className="px-1.5 text-xs font-mono text-[var(--vx-text)]">{fontSize}px</span>
            <button
              type="button"
              aria-label="Increase editor font size"
              onClick={() => setFontSize((s) => Math.min(24, s + 1))}
              className="px-2 py-1 text-xs text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>

          <Button
            size="sm"
            variant="ghost"
            aria-pressed={minimap}
            onClick={() => setMinimap((m) => !m)}
            title="Toggle Minimap"
          >
            <span className="text-xs">Minimap</span>
          </Button>

          <select
            aria-label="Editor color theme"
            value={editorTheme}
            onChange={(e) => setEditorTheme(e.target.value as 'auto' | 'vs-dark' | 'vs')}
            className="bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)] rounded-[var(--vx-radius-sm)] px-2 py-1 text-xs"
          >
            <option value="auto">Auto Theme</option>
            <option value="vs-dark">Monaco Dark</option>
            <option value="vs">Monaco Light</option>
          </select>

          <Button
            size="sm"
            variant={distractionFree ? 'primary' : 'ghost'}
            aria-pressed={distractionFree}
            onClick={() => setDistractionFree((d) => !d)}
            title="Distraction-free mode"
          >
            {distractionFree ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">Focus</span>
          </Button>

          {/* Zero-Auth Download Menu */}
          <div className="relative">
            <Button
              size="sm"
              variant="secondary"
              aria-expanded={downloadMenuOpen}
              onClick={() => setDownloadMenuOpen((v) => !v)}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download</span>
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
            </Button>

            {downloadMenuOpen && (
              <div
                role="menu"
                aria-label="Download options"
                className="absolute right-0 mt-1.5 w-56 rounded-[var(--vx-radius-md)] border border-[var(--vx-border-strong)] bg-[var(--vx-surface-1)] shadow-xl p-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={!activeFile}
                  onClick={() => {
                    if (activeFile) {
                      downloadSingleFile(activeFile.name, activeFile.content ?? '');
                      setStatusMessage(`Downloaded "${activeFile.name}".`);
                    }
                    setDownloadMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-text)] bg-transparent border-0 cursor-pointer disabled:opacity-40"
                >
                  Download current file
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const count = downloadAllFilesIndividually(workspace);
                    setStatusMessage(`Initiated download for ${count} file(s).`);
                    setDownloadMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
                >
                  Download all files
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    const zipName = await downloadProjectZip(workspace);
                    setStatusMessage(`Exported ZIP archive "${zipName}".`);
                    setDownloadMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-cyan)] font-medium bg-transparent border-0 cursor-pointer"
                >
                  Download project ZIP (.zip)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const bundleName = exportProjectJsonBundle(workspace);
                    setStatusMessage(`Exported project bundle "${bundleName}".`);
                    setDownloadMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
                >
                  Export project JSON
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main 3-Pane IDE Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANEL: Project Explorer */}
        {effectiveLeft && (
          <>
            <aside
              aria-label="Project explorer"
              style={{ width: `${leftWidth}px` }}
              className="shrink-0 border-r border-[var(--vx-border)] bg-[var(--vx-surface-1)] flex flex-col min-h-0"
            >
              <div className="p-2.5 border-b border-[var(--vx-border)] flex items-center justify-between gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--vx-text-muted)] truncate">
                  {workspace.projectName}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="New file"
                    title="New file"
                    onClick={() => openNewFileModal()}
                    className="p-1.5 rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
                  >
                    <FilePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="New folder"
                    title="New folder"
                    onClick={() => openNewFolderModal()}
                    className="p-1.5 rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Import local files"
                    title="Import local files"
                    onClick={() => importInputRef.current?.click()}
                    className="p-1.5 rounded hover:bg-[var(--vx-surface-2)] text-[var(--vx-text-muted)] hover:text-[var(--vx-text)] bg-transparent border-0 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleImportFiles}
                  />
                </div>
              </div>

              <div className="p-2 border-b border-[var(--vx-border)]">
                <label className="relative block">
                  <span className="sr-only">Search project files</span>
                  <Search
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--vx-text-subtle)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search files..."
                    className="w-full pl-8 pr-2.5 py-1 text-xs rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border)] text-[var(--vx-text)]"
                  />
                </label>
              </div>

              <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5" role="tree" aria-label="Workspace files">
                {treeNodes.map((node) => {
                  if (isHiddenByCollapsedParent(node.path)) return null;
                  const depth = node.path.split('/').length - 1;
                  const isActive = node.kind === 'file' && node.path === workspace.activeFilePath;
                  const isCollapsed = collapsedFolders.has(node.path);

                  return (
                    <div
                      key={node.id}
                      role="treeitem"
                      aria-selected={isActive}
                      className={cn(
                        'group flex items-center justify-between gap-1 rounded-[var(--vx-radius-sm)] px-2 py-1 text-xs',
                        isActive
                          ? 'bg-[var(--vx-surface-3)] text-[var(--vx-text)] font-medium'
                          : 'text-[var(--vx-text-muted)] hover:bg-[var(--vx-surface-2)] hover:text-[var(--vx-text)]'
                      )}
                      style={{ paddingLeft: `${depth * 12 + 8}px` }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (node.kind === 'folder') {
                            toggleFolder(node.path);
                          } else {
                            setWorkspace((ws) => openTab(ws, node.path));
                          }
                        }}
                        className="flex items-center gap-1.5 flex-1 min-w-0 text-left bg-transparent border-0 text-inherit cursor-pointer p-0"
                      >
                        {node.kind === 'folder' ? (
                          <>
                            {isCollapsed ? (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--vx-amber)]" aria-hidden="true" />
                          </>
                        ) : (
                          <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[var(--vx-cyan)]" aria-hidden="true" />
                        )}
                        <span className="truncate">{node.name}</span>
                      </button>

                      <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 flex items-center gap-0.5 shrink-0">
                        {node.kind === 'file' && (
                          <button
                            type="button"
                            aria-label={`Duplicate ${node.name}`}
                            title="Duplicate"
                            onClick={() => setWorkspace((ws) => duplicateFileNode(ws, node.path))}
                            className="p-1 rounded hover:bg-[var(--vx-surface-3)] bg-transparent border-0 text-inherit cursor-pointer"
                          >
                            <Copy className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Rename ${node.name}`}
                          title="Rename"
                          onClick={() => {
                            setModalError(null);
                            setModalInput(node.path);
                            setModalMode({ type: 'rename', target: node });
                          }}
                          className="p-1 rounded hover:bg-[var(--vx-surface-3)] bg-transparent border-0 text-inherit cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${node.name}`}
                          title="Delete"
                          onClick={() => {
                            setModalError(null);
                            setModalMode({ type: 'delete', target: node });
                          }}
                          className="p-1 rounded hover:bg-red-500/20 text-[var(--vx-red)] bg-transparent border-0 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-2.5 border-t border-[var(--vx-border)] text-[11px] text-[var(--vx-text-subtle)] flex items-center justify-between">
                <span>Local Guest Storage</span>
                <Badge tone="green">Autosaved</Badge>
              </div>
            </aside>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize project explorer"
              onMouseDown={(e) => startDragResize('left', e)}
              className="w-1 cursor-col-resize bg-transparent hover:bg-[var(--vx-violet)]/50 transition-colors"
            />
          </>
        )}

        {/* CENTER COLUMN: Tabs + Monaco + Bottom I/O Panel */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Open Tabs */}
          <div
            role="tablist"
            aria-label="Open files"
            className="flex items-center overflow-x-auto border-b border-[var(--vx-border)] bg-[var(--vx-surface-1)] min-h-9"
          >
            {workspace.openTabPaths.map((tabPath) => {
              const name = tabPath.split('/').pop() ?? tabPath;
              const isSelected = tabPath === workspace.activeFilePath;
              return (
                <div
                  key={tabPath}
                  className={cn(
                    'flex items-center border-r border-[var(--vx-border)] text-xs shrink-0',
                    isSelected
                      ? 'bg-[var(--vx-bg)] text-[var(--vx-text)] border-t-2 border-t-[var(--vx-violet)]'
                      : 'bg-[var(--vx-surface-1)] text-[var(--vx-text-muted)] hover:bg-[var(--vx-surface-2)]'
                  )}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setWorkspace((ws) => openTab(ws, tabPath))}
                    className="px-3 py-2 bg-transparent border-0 text-inherit cursor-pointer font-mono"
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${name}`}
                    onClick={() => setWorkspace((ws) => closeTab(ws, tabPath))}
                    className="pr-2 py-2 bg-transparent border-0 text-[var(--vx-text-subtle)] hover:text-[var(--vx-text)] cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Monaco Editor Canvas */}
          <div className="flex-1 min-h-0 relative bg-[var(--vx-bg)]">
            {activeFile ? (
              <>
                <Editor
                  height="100%"
                  path={activeFile.path}
                  language={activeLangDef.monacoLanguage}
                  value={activeFile.content ?? ''}
                  theme={resolvedMonacoTheme}
                  onMount={handleEditorMount}
                  onChange={(val) =>
                    setWorkspace((ws) => updateFileContent(ws, activeFile.path, val ?? ''))
                  }
                  options={{
                    fontSize,
                    fontFamily: 'JetBrains Mono, monospace',
                    minimap: { enabled: minimap },
                    folding: true,
                    lineNumbers: 'on',
                    autoIndent: 'full',
                    matchBrackets: 'always',
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    padding: { top: 12 },
                  }}
                />
                {!monacoReady && (
                  <textarea
                    aria-label={`Fallback code editor for ${activeFile.name}`}
                    value={activeFile.content ?? ''}
                    onChange={(e) =>
                      setWorkspace((ws) => updateFileContent(ws, activeFile.path, e.target.value))
                    }
                    className="sr-only"
                  />
                )}
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <FileCode2 className="w-8 h-8 text-[var(--vx-text-subtle)] mb-3" aria-hidden="true" />
                <p className="text-sm text-[var(--vx-text-muted)] m-0">
                  No file open. Select a file from the Explorer or create a new one.
                </p>
                <Button
                  size="sm"
                  variant="primary"
                  className="mt-4"
                  onClick={() => openNewFileModal()}
                >
                  Create New File
                </Button>
              </div>
            )}
          </div>

          {/* BOTTOM PANEL: stdin / stdout / stderr / status */}
          {effectiveBottom && (
            <>
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize bottom console panel"
                onMouseDown={(e) => startDragResize('bottom', e)}
                className="h-1 cursor-row-resize bg-transparent hover:bg-[var(--vx-violet)]/50 transition-colors"
              />
              <section
                aria-label="Execution input and output"
                style={{ height: `${bottomHeight}px` }}
                className="shrink-0 border-t border-[var(--vx-border)] bg-[var(--vx-surface-1)] flex flex-col"
              >
                <div className="px-3 border-b border-[var(--vx-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1" role="tablist" aria-label="Console tabs">
                    {(
                      [
                        ['stdout', 'Output'],
                        ['stdin', 'Input (stdin)'],
                        ['stderr', 'Errors'],
                        ['status', 'Status'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={bottomTab === id}
                        onClick={() => setBottomTab(id)}
                        className={cn(
                          'px-2.5 py-2 text-xs font-medium bg-transparent border-0 border-b-2 cursor-pointer',
                          bottomTab === id
                            ? 'border-[var(--vx-violet)] text-[var(--vx-text)]'
                            : 'border-transparent text-[var(--vx-text-muted)] hover:text-[var(--vx-text)]'
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--vx-text-subtle)]">
                    {execResult && (
                      <Badge
                        tone={
                          execResult.status === 'ok'
                            ? 'green'
                            : execResult.status === 'unavailable'
                              ? 'amber'
                              : 'red'
                        }
                      >
                        {execResult.status.toUpperCase()} • {execResult.durationMs} ms
                      </Badge>
                    )}
                    <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Target: {activeLangDef.capabilities.runtimeTarget}</span>
                  </div>
                </div>

                <div className="flex-1 p-3 overflow-auto font-mono text-xs">
                  {bottomTab === 'stdin' ? (
                    <textarea
                      aria-label="Standard input"
                      value={stdinValue}
                      onChange={(e) => setStdinValue(e.target.value)}
                      placeholder="Enter standard input passed to your program..."
                      className="w-full h-full resize-none bg-[var(--vx-bg)] border border-[var(--vx-border)] rounded-[var(--vx-radius-sm)] p-2 text-[var(--vx-text)] font-mono text-xs"
                    />
                  ) : bottomTab === 'stdout' ? (
                    execResult ? (
                      <div className="space-y-3">
                        {execResult.stdout ? (
                          <pre className="m-0 whitespace-pre-wrap text-[var(--vx-text)]">
                            {execResult.stdout}
                          </pre>
                        ) : (
                          <p className="text-[var(--vx-text-subtle)] m-0">
                            {execResult.status === 'ok'
                              ? '(Program exited with 0 bytes on stdout)'
                              : statusMessage}
                          </p>
                        )}
                        {execResult.sqlTables && execResult.sqlTables.length > 0 && (
                          <div className="space-y-3 pt-2 border-t border-[var(--vx-border)]">
                            {execResult.sqlTables.map((tbl, idx) => (
                              <div key={idx} className="overflow-x-auto">
                                <table className="w-full border-collapse text-left text-xs">
                                  <caption className="text-left text-[11px] text-[var(--vx-text-subtle)] pb-1">
                                    {tbl.statement}
                                  </caption>
                                  <thead>
                                    <tr className="border-b border-[var(--vx-border)] bg-[var(--vx-surface-2)]">
                                      {tbl.columns.map((col) => (
                                        <th key={col} scope="col" className="px-2.5 py-1.5 font-semibold">
                                          {col}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {tbl.rows.map((row, rIdx) => (
                                      <tr key={rIdx} className="border-b border-[var(--vx-border)]/60">
                                        {row.map((cell, cIdx) => (
                                          <td key={cIdx} className="px-2.5 py-1">
                                            {String(cell ?? 'NULL')}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[var(--vx-text-muted)] m-0">{statusMessage}</p>
                    )
                  ) : bottomTab === 'stderr' ? (
                    execResult && (execResult.stderr || execResult.compileOutput || execResult.unavailableReason) ? (
                      <pre className="m-0 whitespace-pre-wrap text-[var(--vx-red)]">
                        {execResult.compileOutput || execResult.stderr || execResult.unavailableReason}
                      </pre>
                    ) : (
                      <p className="text-[var(--vx-text-subtle)] m-0">No runtime or compilation errors reported.</p>
                    )
                  ) : (
                    <div className="space-y-1.5 text-[var(--vx-text-muted)]">
                      <div>Active file: {activeFile?.path ?? 'None'}</div>
                      <div>Language: {activeLangDef.name} ({activeLangDef.extension})</div>
                      <div>
                        Capabilities: Syntax={String(activeLangDef.capabilities.syntax)} |
                        Execute={String(canExecuteActive)} |
                        Trace={activeLangDef.capabilities.traceDepth}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>
                          Native Sandbox: {sandboxHealth ? sandboxHealth.message : 'Not checked'}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            void checkSandboxHealth().then(setSandboxHealth);
                          }}
                        >
                          Probe Sandbox
                        </Button>
                      </div>
                      <div aria-live="polite" className="text-[var(--vx-cyan)]">
                        {statusMessage}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>

        {/* RIGHT PANEL: AI / Variable Inspector / Call Stack / Visualizer */}
        {effectiveRight && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize inspector panel"
              onMouseDown={(e) => startDragResize('right', e)}
              className="w-1 cursor-col-resize bg-transparent hover:bg-[var(--vx-violet)]/50 transition-colors"
            />
            <aside
              aria-label="Inspector, visualizer, and AI assistant"
              style={{ width: `${rightWidth}px` }}
              className="shrink-0 border-l border-[var(--vx-border)] bg-[var(--vx-surface-1)] flex flex-col min-h-0"
            >
              <div className="px-1 border-b border-[var(--vx-border)] grid grid-cols-5">
                {(
                  [
                    ['inspector', 'Vars', Layers],
                    ['stack', 'Stack', Code2Icon],
                    ['visualizer', 'Visual', Eye],
                    ['preview', 'Preview', Play],
                    ['ai', 'AI', Bot],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRightTab(id)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium bg-transparent border-0 border-b-2 cursor-pointer',
                      rightTab === id
                        ? 'border-[var(--vx-cyan)] text-[var(--vx-text)]'
                        : 'border-transparent text-[var(--vx-text-muted)] hover:text-[var(--vx-text)]'
                    )}
                  >
                    <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex-1 p-4 overflow-y-auto text-xs space-y-3">
                {rightTab === 'preview' && (
                  <div className="h-full flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Badge tone="cyan">Sandboxed HTML/CSS</Badge>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const files = workspace.nodes
                            .filter((n) => n.kind === 'file')
                            .map((n) => ({ path: n.path, content: n.content ?? '' }));
                          setHtmlPreviewDoc(
                            buildSandboxedHtmlPreview(files, activeFile?.path ?? 'index.html')
                          );
                        }}
                      >
                        Refresh
                      </Button>
                    </div>
                    {htmlPreviewDoc ? (
                      <iframe
                        title="Sandboxed HTML and CSS preview"
                        sandbox="allow-scripts"
                        srcDoc={htmlPreviewDoc}
                        className="w-full flex-1 min-h-64 rounded-[var(--vx-radius-sm)] border border-[var(--vx-border)] bg-white"
                      />
                    ) : (
                      <p className="text-[var(--vx-text-muted)] m-0">
                        Open an <code>.html</code> or <code>.css</code> file and click{' '}
                        <strong>Live Preview</strong> to render inside an isolated sandboxed iframe.
                      </p>
                    )}
                  </div>
                )}
                {rightTab === 'inspector' && (
                  <div className="space-y-3">
                    <Badge tone="cyan">Variable Inspector</Badge>
                    {traceFrameState ? (
                      <VariableInspectorView state={traceFrameState} />
                    ) : (
                      <p className="text-[var(--vx-text-muted)] leading-relaxed m-0">
                        Click <strong>Visualize</strong> to record an execution trace and inspect
                        variables, scopes, and mutations step-by-step.
                      </p>
                    )}
                  </div>
                )}
                {rightTab === 'stack' && (
                  <div className="space-y-3">
                    <Badge tone="violet">Call Stack</Badge>
                    {traceFrameState ? (
                      <CallStackView state={traceFrameState} />
                    ) : (
                      <p className="text-[var(--vx-text-muted)] leading-relaxed m-0">
                        Active stack frames, function arguments, and return values appear here during
                        trace replay.
                      </p>
                    )}
                  </div>
                )}
                {rightTab === 'visualizer' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="violet">Execution Visualizer</Badge>
                      {trace && (
                        <span className="text-[11px] font-mono text-[var(--vx-text-subtle)]">
                          {trace.metadata.totalEvents} events
                        </span>
                      )}
                    </div>
                    {trace && traceFrameState ? (
                      <div className="space-y-3">
                        <TimelineControls
                          stepIndex={traceStep}
                          totalSteps={trace.events.length}
                          isPlaying={tracePlaying}
                          speed={traceSpeed}
                          onStepChange={(s) => {
                            setTracePlaying(false);
                            setTraceStep(s);
                          }}
                          onTogglePlay={() => {
                            if (traceStep >= trace.events.length - 1) setTraceStep(0);
                            setTracePlaying((p) => !p);
                          }}
                          onRestart={() => {
                            setTracePlaying(false);
                            setTraceStep(0);
                          }}
                          onSpeedChange={setTraceSpeed}
                        />
                        <DataStructureView state={traceFrameState} />
                        <MemoryExplorerView state={traceFrameState} coverage={trace.coverage} />
                        {traceFrameState.recursionNodes.length > 0 && (
                          <RecursionTreeView state={traceFrameState} />
                        )}
                      </div>
                    ) : (
                      <p className="text-[var(--vx-text-muted)] leading-relaxed m-0">
                        Trace coverage for {activeLangDef.name}:{' '}
                        <strong className="text-[var(--vx-text)]">
                          {activeLangDef.capabilities.traceDepth}
                        </strong>
                        . Click <strong>Visualize</strong> in the toolbar to step through execution
                        in the editor.
                      </p>
                    )}
                  </div>
                )}
                {rightTab === 'ai' && (
                  <AiAssistantPanel
                    language={activeLangDef.id}
                    fileName={activeFile?.path ?? 'untitled'}
                    code={activeFile?.content ?? ''}
                    selectedCode={selectedEditorText}
                    errorOutput={execResult?.compileOutput || execResult?.stderr}
                    trace={trace}
                  />
                )}
              </div>
            </aside>
          </>
        )}
      </div>

      {/* Native <dialog> Modals for File/Folder CRUD */}
      <ModalDialog
        open={modalMode !== null}
        title={
          modalMode?.type === 'new-file'
            ? 'Create New File'
            : modalMode?.type === 'new-folder'
              ? 'Create New Folder'
              : modalMode?.type === 'rename'
                ? `Rename ${modalMode.target.name}`
                : modalMode?.type === 'delete'
                  ? `Delete ${modalMode.target.name}?`
                  : ''
        }
        onClose={() => setModalMode(null)}
      >
        <form onSubmit={handleModalSubmit} className="space-y-4">
          {modalMode?.type === 'delete' ? (
            <p className="text-sm text-[var(--vx-text-muted)] m-0">
              This will permanently remove{' '}
              <code className="text-[var(--vx-text)]">{modalMode.target.path}</code>
              {modalMode.target.kind === 'folder' ? ' and all files inside it' : ''} from your local
              workspace.
            </p>
          ) : (
            <>
              <div>
                <label
                  htmlFor="modal-path-input"
                  className="block text-xs font-medium text-[var(--vx-text-muted)] mb-1.5"
                >
                  Relative Path
                </label>
                <input
                  id="modal-path-input"
                  type="text"
                  autoFocus
                  required
                  value={modalInput}
                  onChange={(e) => setModalInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)] font-mono"
                />
              </div>

              {modalMode?.type === 'new-file' && (
                <div>
                  <label
                    htmlFor="modal-lang-select"
                    className="block text-xs font-medium text-[var(--vx-text-muted)] mb-1.5"
                  >
                    Starter Template Language
                  </label>
                  <select
                    id="modal-lang-select"
                    value={modalLanguage}
                    onChange={(e) => {
                      const nextLang = e.target.value as LanguageId;
                      setModalLanguage(nextLang);
                      const def = getLanguageDefinition(nextLang);
                      if (!modalInput.includes('.') || modalInput.startsWith('untitled.')) {
                        setModalInput(def.defaultFileName);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm rounded-[var(--vx-radius-sm)] bg-[var(--vx-surface-2)] border border-[var(--vx-border-strong)] text-[var(--vx-text)]"
                  >
                    {ALL_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.extension})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {modalError && (
            <p role="alert" className="text-xs text-[var(--vx-red)] m-0">
              {modalError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalMode(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={modalMode?.type === 'delete' ? 'danger' : 'primary'}
            >
              {modalMode?.type === 'delete' ? 'Delete' : 'Confirm'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

function Code2Icon({ className }: { className?: string }) {
  return <Layers className={className} aria-hidden="true" />;
}
