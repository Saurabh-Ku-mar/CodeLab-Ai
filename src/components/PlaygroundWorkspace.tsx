import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Download,
  Eye,
  FolderTree,
  LayoutTemplate,
  Package,
  Play,
  Redo2,
  Save,
  Share2,
  Sparkles,
  Square,
  Terminal,
  Undo2,
  Wand2,
} from 'lucide-react';
import { copyToClipboard } from '../lib/clipboard';
import { analyzeProjectProblems } from '../lib/diagnostics';
import { formatCode } from '../lib/formatter';
import { LANGUAGE_REGISTRY } from '../lib/languages';
import { runJsInWorker, runPythonInPyodide, stopAllWorkers } from '../lib/runtimes/workerRunners';
import { downloadTextFile, exportProjectToZip, triggerBlobDownload } from '../lib/zip';
import { useIdeStore } from '../store/useIdeStore';
import { AiAssistantPanel } from './AiAssistantPanel';
import { BottomPanel } from './BottomPanel';
import { CodeEditor } from './CodeEditor';
import { FileSidebar } from './FileSidebar';
import { PackageManagerModal } from './PackageManagerModal';
import { PreviewPane } from './PreviewPane';
import { PythonLearnModal } from './PythonLearnModal';

type MobileTab = 'files' | 'code' | 'preview' | 'console' | 'ai';

export const PlaygroundWorkspace: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const settings = useIdeStore((s) => s.settings);
  const isRunning = useIdeStore((s) => s.isRunning);
  const saveState = useIdeStore((s) => s.saveState);
  const editorCommands = useIdeStore((s) => s.editorCommands);

  const renameProject = useIdeStore((s) => s.renameProject);
  const saveCurrentProject = useIdeStore((s) => s.saveCurrentProject);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const bumpPreviewNonce = useIdeStore((s) => s.bumpPreviewNonce);
  const setPreviewError = useIdeStore((s) => s.setPreviewError);
  const setProblems = useIdeStore((s) => s.setProblems);
  const setBottomTab = useIdeStore((s) => s.setBottomTab);
  const pythonExecutionMode = useIdeStore((s) => s.pythonExecutionMode);
  const setPythonExecutionMode = useIdeStore((s) => s.setPythonExecutionMode);
  const clearOutput = useIdeStore((s) => s.clearOutput);
  const appendOutput = useIdeStore((s) => s.appendOutput);
  const recordExecution = useIdeStore((s) => s.recordExecution);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const activeNonceRef = useRef<string>('');
  const workspaceRowRef = useRef<HTMLDivElement | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [aiInitialAction, setAiInitialAction] = useState<'explain' | 'debug-python'>('explain');
  const [showPkgModal, setShowPkgModal] = useState(false);
  const [showLearnModal, setShowLearnModal] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('code');
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);

  // Resizable desktop panel dimensions
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [bottomHeight, setBottomHeight] = useState(224);
  const [previewWidthPct, setPreviewWidthPct] = useState(46);

  const activeFile = activeProject?.files.find((f) => f.path === activeProject.activeFilePath);
  const isPythonContext = Boolean(
    activeProject?.runtimeMode === 'python' ||
      activeFile?.language === 'python' ||
      activeFile?.language === 'bash' ||
      activeProject?.files.some((f) => f.language === 'python')
  );

  const startResizeSidebar = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(400, Math.max(180, startWidth + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResizeBottom = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = bottomHeight;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(480, Math.max(140, startH - (ev.clientY - startY)));
      setBottomHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResizePreview = (e: React.MouseEvent) => {
    e.preventDefault();
    const rowEl = workspaceRowRef.current;
    if (!rowEl) return;
    const rect = rowEl.getBoundingClientRect();
    const onMove = (ev: MouseEvent) => {
      const rightOffset = rect.right - ev.clientX - (showAiDrawer ? 384 : 0);
      const available = Math.max(300, rect.width - sidebarWidth - (showAiDrawer ? 384 : 0));
      const pct = Math.min(72, Math.max(25, (rightOffset / available) * 100));
      setPreviewWidthPct(Math.round(pct));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Live diagnostics check
  useEffect(() => {
    if (!activeProject) return;
    const timer = setTimeout(() => {
      const issues = analyzeProjectProblems(activeProject.files);
      setProblems(issues);
    }, 300);
    return () => clearTimeout(timer);
  }, [activeProject, setProblems]);

  // Debounced auto-run for web projects
  useEffect(() => {
    if (!activeProject || !settings.autoRun) return;
    const hasHtml = activeProject.files.some((f) => f.language === 'html');
    if (!hasHtml) return;
    const timer = setTimeout(() => {
      setPreviewError(null);
      bumpPreviewNonce();
    }, settings.autoRunDelayMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.files, settings.autoRun, settings.autoRunDelayMs]);

  const handleRun = useCallback(() => {
    if (!activeProject) return;
    const hasHtml = activeProject.files.some((f) => f.language === 'html');

    if (activeFile?.language === 'python' || (!hasHtml && activeProject.runtimeMode === 'python') || activeFile?.language === 'bash') {
      if (pythonExecutionMode === 'linux' || activeFile?.language === 'bash') {
        setBottomTab('linux-terminal');
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setMobileTab('console');
        }
        return;
      }
      const pyFile =
        activeFile?.language === 'python'
          ? activeFile
          : activeProject.files.find((f) => f.language === 'python');
      if (pyFile) {
        runPythonInPyodide(pyFile.content, pyFile.name, activeProject.files);
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setMobileTab('console');
        }
      }
      return;
    }

    if (hasHtml) {
      setPreviewError(null);
      bumpPreviewNonce();
      recordExecution({
        projectId: activeProject.id,
        filePath: activeProject.entryHtmlPath || 'index.html',
        runtime: 'web',
        status: 'success',
        durationMs: 0,
        outputPreview: 'Sandboxed HTML/CSS/JS preview refreshed',
      });
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileTab('preview');
      }
      return;
    }

    if (activeFile && (activeFile.language === 'javascript' || activeFile.language === 'typescript')) {
      runJsInWorker(activeFile.content, activeFile.language === 'typescript', activeFile.name);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileTab('console');
      }
      return;
    }

    if (activeFile?.language === 'markdown') {
      bumpPreviewNonce();
      recordExecution({
        projectId: activeProject.id,
        filePath: activeFile.path,
        runtime: 'markdown',
        status: 'success',
        durationMs: 0,
        outputPreview: 'Rendered sanitized Markdown preview',
      });
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileTab('preview');
      }
      return;
    }

    // Honest explanation when a runtime is unavailable
    const meta = activeFile ? LANGUAGE_REGISTRY[activeFile.language] : null;
    clearOutput();
    appendOutput({
      stream: 'info',
      text: meta
        ? `${meta.label}: ${meta.runtimeDescription}`
        : 'No executable runtime found for the current file.',
    });
    setBottomTab('output');
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileTab('console');
    }
  }, [
    activeProject,
    activeFile,
    pythonExecutionMode,
    setPreviewError,
    bumpPreviewNonce,
    recordExecution,
    clearOutput,
    appendOutput,
    setBottomTab,
  ]);

  const handleStop = () => {
    stopAllWorkers();
    setPreviewError(null);
    if (iframeRef.current) {
      iframeRef.current.srcdoc =
        '<!DOCTYPE html><html><body style="background:#050B16;color:#94A3B8;font-family:system-ui;padding:24px;">Preview stopped. Click Run to reload.</body></html>';
    }
  };

  const handleFormat = () => {
    if (!activeFile) return;
    try {
      const formatted = formatCode(activeFile.content, activeFile.language, settings.tabSize);
      updateFileContent(activeFile.path, formatted);
    } catch {
      setBottomTab('problems');
    }
  };

  const handleShare = async () => {
    if (!activeProject) return;
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: activeProject.name,
          description: activeProject.description,
          entryHtmlPath: activeProject.entryHtmlPath,
          files: activeProject.files.map((f) => ({
            path: f.path,
            name: f.name,
            language: f.language,
            content: f.content,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShareMessage(data.error || 'Could not create share link.');
      } else {
        const fullUrl = `${window.location.origin}${data.urlPath}`;
        const ok = await copyToClipboard(fullUrl);
        setShareMessage(ok ? 'Share link copied to clipboard' : fullUrl);
      }
    } catch {
      setShareMessage('Failed to create share snapshot.');
    }
    setTimeout(() => setShareMessage(null), 3500);
  };

  const handleDownloadZip = async () => {
    if (!activeProject) return;
    const blob = await exportProjectToZip(activeProject);
    const slug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project';
    triggerBlobDownload(blob, `${slug}.zip`);
    setShowDownloadMenu(false);
  };

  const handleEvalConsole = (code: string) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          channel: 'codelab-preview',
          nonce: activeNonceRef.current,
          type: 'eval',
          code,
        },
        '*'
      );
      return;
    }

    // Fallback: evaluate REPL expression in isolated JS Web Worker when no HTML preview is active
    runJsInWorker(
      `try { const __res = eval(${JSON.stringify(code)}); if (__res !== undefined) console.log(__res); } catch (e) { console.error(e); }`,
      false,
      'repl.js'
    );
  };

  if (!activeProject) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-x-hidden bg-slate-50 dark:bg-[#050B16]">
      {/* Workspace Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-[#1E2D45] dark:bg-[#091426]">
        {/* Left: Project Name & Save State */}
        <div className="flex min-w-0 items-center gap-2">
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void renameProject(activeProject.id, nameDraft);
                setEditingName(false);
              }}
            >
              <input
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={() => {
                  void renameProject(activeProject.id, nameDraft);
                  setEditingName(false);
                }}
                className="rounded border border-cyan-500 bg-slate-50 px-2 py-1 text-sm font-semibold text-slate-900 outline-none dark:bg-[#050B16] dark:text-[#F1F5F9]"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameDraft(activeProject.name);
                setEditingName(true);
              }}
              title="Click to rename project"
              className="truncate text-sm font-semibold text-slate-900 hover:text-cyan-600 dark:text-[#F1F5F9] dark:hover:text-cyan-400"
            >
              {activeProject.name}
            </button>
          )}
          <span className="hidden text-xs text-slate-500 sm:inline dark:text-[#718096]">
            · {saveState === 'saving' ? 'Saving...' : saveState === 'unsaved' ? 'Unsaved' : 'Saved'}
          </span>
        </div>

        {/* Center/Right: Action Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isPythonContext && (
            <div
              className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#1E2D45] dark:bg-[#050B16]"
              role="group"
              aria-label="Python execution runtime mode"
            >
              <button
                type="button"
                onClick={() => {
                  setPythonExecutionMode('browser');
                  setBottomTab('output');
                }}
                className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  pythonExecutionMode === 'browser'
                    ? 'bg-white text-cyan-700 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Browser Python
              </button>
              <button
                type="button"
                onClick={() => {
                  setPythonExecutionMode('linux');
                  setBottomTab('linux-terminal');
                }}
                className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  pythonExecutionMode === 'linux'
                    ? 'bg-white text-cyan-700 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Linux Terminal
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleRun}
            className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 md:h-8"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={handleStop}
            title="Stop execution / reset preview"
            className={`flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors md:h-8 ${
              isRunning
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <Square className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Stop</span>
          </button>

          <button
            type="button"
            onClick={() => void saveCurrentProject('Manual save')}
            title="Save & create restore point (Ctrl/Cmd + S)"
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:h-8 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <div className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={() => editorCommands.undo?.()}
              title="Undo"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editorCommands.redo?.()}
              title="Redo"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFormat}
              title="Format active file"
              className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Format</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleShare()}
            title="Create shareable project snapshot link"
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:h-8 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            {shareMessage ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Share2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{shareMessage ? 'Copied' : 'Share'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDownloadMenu((v) => !v)}
              title="Download ZIP or active file"
              className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:h-8 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            {showDownloadMenu && (
              <div className="absolute right-0 z-30 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-[#1E2D45] dark:bg-[#101D30]">
                <button
                  type="button"
                  onClick={() => void handleDownloadZip()}
                  className="block w-full rounded px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#1E2D45]"
                >
                  Download Project (.zip)
                </button>
                {activeFile && (
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(activeFile.name, activeFile.content);
                      setShowDownloadMenu(false);
                    }}
                    className="block w-full rounded px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#1E2D45]"
                  >
                    Download {activeFile.name}
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowPkgModal(true)}
            title="Manage npm and Python Pyodide packages"
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:h-8 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <Package className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Packages</span>
          </button>

          {isPythonContext && (
            <button
              type="button"
              onClick={() => setShowLearnModal(true)}
              title="Open Python starter exercises, error guide, and official docs"
              className="flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:h-8 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
              <span className="hidden lg:inline">Learn</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSection('visual-builder')}
            title="Switch to Visual Builder for this project"
            className="hidden h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:flex dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Visual</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAiDrawer((v) => !v)}
            className={`hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium md:flex ${
              showAiDrawer
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI</span>
          </button>
        </div>
      </div>

      {/* Mobile Tab Bar */}
      <div className="grid grid-cols-5 border-b border-slate-200 bg-white md:hidden dark:border-[#1E2D45] dark:bg-[#091426]">
        {(
          [
            { id: 'files', label: 'Files', icon: FolderTree },
            { id: 'code', label: 'Code', icon: Code2 },
            { id: 'preview', label: 'Preview', icon: Eye },
            { id: 'console', label: 'Console', icon: Terminal },
            { id: 'ai', label: 'AI', icon: Sparkles },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = mobileTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileTab(t.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active
                  ? 'border-b-2 border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'text-slate-600 dark:text-[#A8B6C8]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Multi-Pane Workspace with Resizable Dividers */}
      <div ref={workspaceRowRef} className="hidden min-h-0 flex-1 md:flex">
        {/* Left File Sidebar */}
        <div className="shrink-0" style={{ width: `${sidebarWidth}px` }}>
          <FileSidebar />
        </div>

        {/* Sidebar Horizontal Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize file explorer (double-click to reset)"
          onMouseDown={startResizeSidebar}
          onDoubleClick={() => setSidebarWidth(240)}
          className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-cyan-500/50"
        />

        {/* Center Editor + Bottom Console/Problems/Output/Network/History */}
        <div className="flex min-w-0 flex-1 flex-col border-r border-slate-200 dark:border-[#1E2D45]">
          <div className="min-h-0 flex-1">
            <CodeEditor
              onRunRequested={handleRun}
              onOpenAiAssist={() => setShowAiDrawer(true)}
            />
          </div>

          {/* Editor/Bottom Vertical Resize Handle */}
          <div
            role="separator"
            aria-orientation="horizontal"
            title="Drag to resize console/output panel (double-click to reset)"
            onMouseDown={startResizeBottom}
            onDoubleClick={() => setBottomHeight(224)}
            className="h-1 shrink-0 cursor-row-resize bg-transparent transition-colors hover:bg-cyan-500/50"
          />

          <div className="shrink-0" style={{ height: `${bottomHeight}px` }}>
            <BottomPanel
              onEvalConsole={handleEvalConsole}
              onExplainError={() => {
                setAiInitialAction('debug-python');
                setShowAiDrawer(true);
              }}
            />
          </div>
        </div>

        {/* Preview Horizontal Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize preview pane (double-click to reset)"
          onMouseDown={startResizePreview}
          onDoubleClick={() => setPreviewWidthPct(46)}
          className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-cyan-500/50"
        />

        {/* Right Live Preview */}
        <div className="min-w-0 shrink-0" style={{ width: `${previewWidthPct}%` }}>
          <PreviewPane iframeRef={iframeRef} activeNonceRef={activeNonceRef} />
        </div>

        {/* Optional AI Drawer */}
        {showAiDrawer && (
          <div className="w-96 shrink-0 border-l border-slate-200 dark:border-[#1E2D45]">
            <AiAssistantPanel
              compact
              initialAction={aiInitialAction}
              onClose={() => setShowAiDrawer(false)}
            />
          </div>
        )}
      </div>

      {/* Mobile Single-Pane Active View */}
      <div className="min-h-0 flex-1 md:hidden">
        {mobileTab === 'files' && <FileSidebar />}
        {mobileTab === 'code' && (
          <CodeEditor onRunRequested={handleRun} onOpenAiAssist={() => setMobileTab('ai')} />
        )}
        {mobileTab === 'preview' && (
          <PreviewPane iframeRef={iframeRef} activeNonceRef={activeNonceRef} />
        )}
        {mobileTab === 'console' && (
          <BottomPanel
            onEvalConsole={handleEvalConsole}
            onExplainError={() => {
              setAiInitialAction('debug-python');
              setMobileTab('ai');
            }}
          />
        )}
        {mobileTab === 'ai' && <AiAssistantPanel compact initialAction={aiInitialAction} />}
      </div>

      <PackageManagerModal open={showPkgModal} onClose={() => setShowPkgModal(false)} />
      <PythonLearnModal
        open={showLearnModal}
        onClose={() => setShowLearnModal(false)}
        onRunPythonCode={(filePath, code) => {
          setPythonExecutionMode('browser');
          runPythonInPyodide(code, filePath.split('/').pop() || filePath, activeProject.files);
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            setMobileTab('console');
          }
        }}
      />
    </div>
  );
};
