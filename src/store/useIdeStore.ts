import { create } from 'zustand';
import { detectLanguageFromPath, LANGUAGE_REGISTRY } from '../lib/languages';
import {
  DEFAULT_SETTINGS,
  deleteProject as dbDeleteProject,
  listProjects,
  listSnapshots,
  loadSettings,
  saveProject as dbSaveProject,
  saveSettings as dbSaveSettings,
  saveSnapshot as dbSaveSnapshot,
} from '../lib/storage/db';
import { instantiateProjectFromTemplate, PROJECT_TEMPLATES } from '../lib/templates';
import type {
  AppSection,
  BottomPanelTab,
  ConsoleEntry,
  EditorSettings,
  ExecutionHistoryEntry,
  NetworkEntry,
  PendingPythonInput,
  ProblemEntry,
  Project,
  ProjectFile,
  ProjectSnapshot,
  PythonPackageInfo,
  RuntimeImageOutput,
  RuntimeOutputEntry,
  SupportedLanguage,
} from '../types/ide';

export interface PythonPackageStatus {
  installing: boolean;
  progress: number | null;
  message: string | null;
  error: string | null;
}

interface IdeState {
  initialized: boolean;
  activeSection: AppSection;
  projects: Project[];
  activeProject: Project | null;
  snapshots: ProjectSnapshot[];
  settings: EditorSettings;

  // Execution & Diagnostics
  isRunning: boolean;
  runtimeStatus: string;
  pyodideProgress: number | null;
  pythonExecutionMode: 'browser' | 'linux';
  pythonSessionVars: Array<{ name: string; typeName: string; preview: string }>;
  consoleEntries: ConsoleEntry[];
  problems: ProblemEntry[];
  networkEntries: NetworkEntry[];
  outputEntries: RuntimeOutputEntry[];
  outputImages: RuntimeImageOutput[];
  pendingInputPrompt: PendingPythonInput | null;
  stdinQueue: string;
  installedPythonPackages: PythonPackageInfo[];
  pythonPkgStatus: PythonPackageStatus;
  executionHistory: ExecutionHistoryEntry[];
  bottomTab: BottomPanelTab;
  previewNonce: number;
  previewError: string | null;

  // Save state
  saveState: 'saved' | 'saving' | 'unsaved';
  lastSavedAt: number | null;

  // Editor action requests (undo/redo/format triggers via editor ref callback)
  editorCommands: {
    undo?: () => void;
    redo?: () => void;
    insertOrReplace?: (content: string) => void;
    getSelection?: () => string;
  };

  // Actions
  init: () => Promise<void>;
  setActiveSection: (section: AppSection) => void;
  setBottomTab: (tab: BottomPanelTab) => void;
  setPythonExecutionMode: (mode: 'browser' | 'linux') => void;
  setPythonSessionVars: (vars: Array<{ name: string; typeName: string; preview: string }>) => void;
  registerEditorCommands: (cmds: IdeState['editorCommands']) => void;

  // Project Management
  openProject: (projectId: string) => Promise<void>;
  createProjectFromTemplate: (templateId: string, name?: string) => Promise<Project>;
  createImportedProject: (name: string, files: ProjectFile[], folders: string[]) => Promise<Project>;
  renameProject: (projectId: string, newName: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<Project | null>;
  deleteProjectById: (projectId: string) => Promise<void>;
  saveCurrentProject: (snapshotLabel?: string) => Promise<void>;
  restoreSnapshot: (snapshotId: string) => Promise<void>;

  // File & Folder Management
  setActiveFile: (filePath: string) => void;
  closeTab: (filePath: string) => void;
  updateFileContent: (filePath: string, content: string) => void;
  updateFileLanguage: (filePath: string, language: SupportedLanguage) => void;
  createFile: (filePath: string, initialContent?: string) => void;
  createFolder: (folderPath: string) => void;
  renameFileOrFolder: (oldPath: string, newPath: string, isFolder: boolean) => void;
  duplicateFile: (filePath: string) => void;
  deleteFileOrFolder: (targetPath: string, isFolder: boolean) => void;
  importFilesToActiveProject: (files: Array<{ path: string; content: string }>) => Promise<number>;
  applyFilesBatch: (files: Array<{ path: string; content: string }>, description?: string) => Promise<void>;
  upsertExternalProject: (project: Project, switchToSection?: AppSection) => Promise<void>;

  // Execution & Console
  setIsRunning: (running: boolean, status?: string) => void;
  setPyodideProgress: (progress: number | null) => void;
  bumpPreviewNonce: () => void;
  setPreviewError: (err: string | null) => void;
  appendConsole: (entry: Omit<ConsoleEntry, 'id' | 'timestamp'>) => void;
  clearConsole: () => void;
  setProblems: (problems: ProblemEntry[]) => void;
  appendNetwork: (entry: NetworkEntry) => void;
  clearNetwork: () => void;
  appendOutput: (entry: Omit<RuntimeOutputEntry, 'id' | 'timestamp'>) => void;
  clearOutput: () => void;
  appendOutputImage: (img: Omit<RuntimeImageOutput, 'id' | 'timestamp'>) => void;
  setPendingInputPrompt: (prompt: PendingPythonInput | null) => void;
  setStdinQueue: (stdin: string) => void;
  setInstalledPythonPackages: (pkgs: PythonPackageInfo[]) => void;
  setPythonPkgStatus: (status: Partial<PythonPackageStatus>) => void;
  recordExecution: (entry: Omit<ExecutionHistoryEntry, 'id' | 'timestamp'>) => void;
  clearExecutionHistory: () => void;

  // Settings
  updateSettings: (partial: Partial<EditorSettings>) => Promise<void>;
}

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

function inferRuntimeMode(files: ProjectFile[], entryHtmlPath?: string): Project['runtimeMode'] {
  if (entryHtmlPath && files.some((f) => f.path === entryHtmlPath)) return 'web';
  if (files.some((f) => f.language === 'html')) return 'web';
  if (files.some((f) => f.language === 'python')) return 'python';
  if (files.some((f) => f.language === 'javascript' || f.language === 'typescript')) return 'js-worker';
  if (files.some((f) => f.language === 'markdown')) return 'markdown';
  return 'unsupported';
}

function applyThemeClass(theme: 'dark' | 'light'): void {
  if (typeof document === 'undefined') return;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

export const useIdeStore = create<IdeState>((set, get) => ({
  initialized: false,
  activeSection: 'playground',
  projects: [],
  activeProject: null,
  snapshots: [],
  settings: DEFAULT_SETTINGS,

  isRunning: false,
  runtimeStatus: 'Ready',
  pyodideProgress: null,
  pythonExecutionMode: 'browser',
  pythonSessionVars: [],
  consoleEntries: [],
  problems: [],
  networkEntries: [],
  outputEntries: [],
  outputImages: [],
  pendingInputPrompt: null,
  stdinQueue: '',
  installedPythonPackages: [],
  pythonPkgStatus: {
    installing: false,
    progress: null,
    message: null,
    error: null,
  },
  executionHistory: [],
  bottomTab: 'console',
  previewNonce: 1,
  previewError: null,

  saveState: 'saved',
  lastSavedAt: null,
  editorCommands: {},

  init: async () => {
    if (get().initialized) return;
    const [savedSettings, existingProjects] = await Promise.all([loadSettings(), listProjects()]);
    applyThemeClass(savedSettings.theme);

    // Check URL ?share=<id>
    let sharedProject: Project | null = null;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const shareId = params.get('share');
      if (shareId && /^[a-f0-9]{16}$/.test(shareId)) {
        try {
          const res = await fetch(`/api/share/${shareId}`);
          if (res.ok) {
            const data = await res.json();
            const sp = data.project;
            const now = Date.now();
            const files: ProjectFile[] = sp.files.map((f: { path: string; name: string; language: SupportedLanguage; content: string }, i: number) => ({
              id: `shared_${now}_${i}`,
              name: f.name,
              path: f.path,
              content: f.content,
              language: f.language || detectLanguageFromPath(f.path),
              updatedAt: now,
            }));
            sharedProject = {
              id: `proj_shared_${now}`,
              name: `${sp.name} (Shared)`,
              description: sp.description || 'Opened from shared snapshot link',
              templateId: 'shared',
              createdAt: now,
              updatedAt: now,
              files,
              folders: [],
              openTabs: files[0] ? [files[0].path] : [],
              activeFilePath: files[0]?.path || '',
              entryHtmlPath: sp.entryHtmlPath || files.find((f) => f.language === 'html')?.path,
              runtimeMode: inferRuntimeMode(files, sp.entryHtmlPath),
            };
            await dbSaveProject(sharedProject);
          }
        } catch {
          // Ignore invalid share fetch and load normal projects
        }
      }
    }

    let projects = existingProjects;
    if (sharedProject) {
      projects = [sharedProject, ...projects];
    }

    if (projects.length === 0) {
      const pyTpl = PROJECT_TEMPLATES.find((t) => t.runtimeMode === 'python') ?? PROJECT_TEMPLATES[0];
      const defaultProj = instantiateProjectFromTemplate(pyTpl, 'My Python Workspace');
      await dbSaveProject(defaultProj);
      projects = [defaultProj];
    }

    const active = sharedProject || projects[0];
    const snaps = active ? await listSnapshots(active.id) : [];

    set({
      initialized: true,
      settings: savedSettings,
      projects,
      activeProject: active,
      snapshots: snaps,
      lastSavedAt: active?.updatedAt ?? null,
    });
  },

  setActiveSection: (section) => set({ activeSection: section }),
  setBottomTab: (tab) => set({ bottomTab: tab }),
  setPythonExecutionMode: (mode) => set({ pythonExecutionMode: mode }),
  setPythonSessionVars: (vars) => set({ pythonSessionVars: vars }),
  registerEditorCommands: (cmds) => set({ editorCommands: cmds }),

  openProject: async (projectId) => {
    const found = get().projects.find((p) => p.id === projectId);
    if (!found) return;
    const snaps = await listSnapshots(found.id);
    set({
      activeProject: found,
      snapshots: snaps,
      consoleEntries: [],
      networkEntries: [],
      outputEntries: [],
      previewError: null,
      previewNonce: get().previewNonce + 1,
      activeSection: 'playground',
      saveState: 'saved',
    });
  },

  createProjectFromTemplate: async (templateId, name) => {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === templateId) || PROJECT_TEMPLATES[0];
    const project = instantiateProjectFromTemplate(tpl, name);
    await dbSaveProject(project);
    set((s) => ({
      projects: [project, ...s.projects],
      activeProject: project,
      snapshots: [],
      consoleEntries: [],
      networkEntries: [],
      outputEntries: [],
      previewError: null,
      previewNonce: s.previewNonce + 1,
      activeSection: 'playground',
      saveState: 'saved',
      lastSavedAt: project.updatedAt,
    }));
    return project;
  },

  createImportedProject: async (name, files, folders) => {
    const now = Date.now();
    const entryHtml = files.find((f) => f.path.toLowerCase() === 'index.html')?.path
      || files.find((f) => f.language === 'html')?.path;
    const firstFile = entryHtml || files[0]?.path || '';
    const project: Project = {
      id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      description: 'Imported from ZIP archive',
      templateId: 'imported',
      createdAt: now,
      updatedAt: now,
      files,
      folders,
      openTabs: firstFile ? [firstFile] : [],
      activeFilePath: firstFile,
      entryHtmlPath: entryHtml,
      runtimeMode: inferRuntimeMode(files, entryHtml),
    };
    await dbSaveProject(project);
    set((s) => ({
      projects: [project, ...s.projects],
      activeProject: project,
      snapshots: [],
      consoleEntries: [],
      networkEntries: [],
      outputEntries: [],
      previewError: null,
      previewNonce: s.previewNonce + 1,
      activeSection: 'playground',
      saveState: 'saved',
      lastSavedAt: now,
    }));
    return project;
  },

  renameProject: async (projectId, newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const now = Date.now();
    const updatedList = get().projects.map((p) =>
      p.id === projectId ? { ...p, name: trimmed, updatedAt: now } : p
    );
    const updatedTarget = updatedList.find((p) => p.id === projectId);
    if (updatedTarget) await dbSaveProject(updatedTarget);
    set((s) => ({
      projects: updatedList,
      activeProject: s.activeProject?.id === projectId && updatedTarget ? updatedTarget : s.activeProject,
    }));
  },

  duplicateProject: async (projectId) => {
    const src = get().projects.find((p) => p.id === projectId);
    if (!src) return null;
    const now = Date.now();
    const copy: Project = {
      ...src,
      id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: `${src.name} Copy`,
      createdAt: now,
      updatedAt: now,
      files: src.files.map((f, i) => ({ ...f, id: `file_${now}_${i}` })),
      folders: [...src.folders],
      openTabs: [...src.openTabs],
    };
    await dbSaveProject(copy);
    set((s) => ({ projects: [copy, ...s.projects] }));
    return copy;
  },

  deleteProjectById: async (projectId) => {
    await dbDeleteProject(projectId);
    const remaining = get().projects.filter((p) => p.id !== projectId);
    let nextActive = get().activeProject;
    if (nextActive?.id === projectId) {
      if (remaining.length > 0) {
        nextActive = remaining[0];
      } else {
        const fresh = instantiateProjectFromTemplate(PROJECT_TEMPLATES[0], 'My Project');
        await dbSaveProject(fresh);
        remaining.push(fresh);
        nextActive = fresh;
      }
    }
    const snaps = nextActive ? await listSnapshots(nextActive.id) : [];
    set({
      projects: remaining,
      activeProject: nextActive,
      snapshots: snaps,
    });
  },

  saveCurrentProject: async (snapshotLabel) => {
    const proj = get().activeProject;
    if (!proj) return;
    set({ saveState: 'saving' });
    const now = Date.now();
    const updated: Project = { ...proj, updatedAt: now };
    await dbSaveProject(updated);

    let snaps = get().snapshots;
    if (snapshotLabel) {
      const snap: ProjectSnapshot = {
        id: `snap_${now}_${Math.random().toString(36).slice(2, 6)}`,
        projectId: updated.id,
        label: snapshotLabel,
        createdAt: now,
        files: updated.files.map((f) => ({ ...f })),
        folders: [...updated.folders],
      };
      await dbSaveSnapshot(snap);
      snaps = await listSnapshots(updated.id);
    }

    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
      snapshots: snaps,
      saveState: 'saved',
      lastSavedAt: now,
    }));
  },

  restoreSnapshot: async (snapshotId) => {
    const proj = get().activeProject;
    const snap = get().snapshots.find((sn) => sn.id === snapshotId);
    if (!proj || !snap) return;
    const now = Date.now();
    const restoredFiles = snap.files.map((f) => ({ ...f, updatedAt: now }));
    const firstPath = restoredFiles[0]?.path || '';
    const updated: Project = {
      ...proj,
      files: restoredFiles,
      folders: [...snap.folders],
      openTabs: restoredFiles.some((f) => f.path === proj.activeFilePath)
        ? proj.openTabs
        : firstPath
          ? [firstPath]
          : [],
      activeFilePath: restoredFiles.some((f) => f.path === proj.activeFilePath)
        ? proj.activeFilePath
        : firstPath,
      updatedAt: now,
    };
    await dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
      previewNonce: s.previewNonce + 1,
      saveState: 'saved',
      lastSavedAt: now,
    }));
  },

  setActiveFile: (filePath) => {
    const proj = get().activeProject;
    if (!proj) return;
    if (!proj.files.some((f) => f.path === filePath)) return;
    const openTabs = proj.openTabs.includes(filePath) ? proj.openTabs : [...proj.openTabs, filePath];
    const updated: Project = { ...proj, openTabs, activeFilePath: filePath };
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  },

  closeTab: (filePath) => {
    const proj = get().activeProject;
    if (!proj) return;
    const nextTabs = proj.openTabs.filter((t) => t !== filePath);
    let nextActive = proj.activeFilePath;
    if (nextActive === filePath) {
      nextActive = nextTabs[nextTabs.length - 1] || '';
    }
    const updated: Project = { ...proj, openTabs: nextTabs, activeFilePath: nextActive };
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  },

  updateFileContent: (filePath, content) => {
    const proj = get().activeProject;
    if (!proj) return;
    const now = Date.now();
    const updatedFiles = proj.files.map((f) =>
      f.path === filePath ? { ...f, content, updatedAt: now } : f
    );
    const updated: Project = { ...proj, files: updatedFiles, updatedAt: now };
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
      saveState: 'unsaved',
    }));

    if (get().settings.autoSave) {
      if (autoSaveTimer) clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        void get().saveCurrentProject();
      }, 650);
    }
  },

  updateFileLanguage: (filePath, language) => {
    const proj = get().activeProject;
    if (!proj) return;
    const now = Date.now();
    const updatedFiles = proj.files.map((f) =>
      f.path === filePath ? { ...f, language, updatedAt: now } : f
    );
    const updated: Project = {
      ...proj,
      files: updatedFiles,
      runtimeMode: inferRuntimeMode(updatedFiles, proj.entryHtmlPath),
      updatedAt: now,
    };
    void dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  },

  createFile: (filePath, initialContent = '') => {
    const proj = get().activeProject;
    if (!proj) return;
    const clean = filePath.replace(/^\/+/, '').trim();
    if (!clean || clean.includes('..')) return;
    if (proj.files.some((f) => f.path === clean)) return;

    const now = Date.now();
    const parts = clean.split('/');
    const name = parts[parts.length - 1];
    const folderSet = new Set(proj.folders);
    for (let i = 1; i < parts.length; i++) {
      folderSet.add(parts.slice(0, i).join('/'));
    }

    const newFile: ProjectFile = {
      id: `file_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      path: clean,
      content: initialContent,
      language: detectLanguageFromPath(clean),
      updatedAt: now,
    };

    const updatedFiles = [...proj.files, newFile];
    const updated: Project = {
      ...proj,
      files: updatedFiles,
      folders: Array.from(folderSet).sort(),
      openTabs: [...proj.openTabs, clean],
      activeFilePath: clean,
      entryHtmlPath: proj.entryHtmlPath || (newFile.language === 'html' ? clean : undefined),
      runtimeMode: inferRuntimeMode(updatedFiles, proj.entryHtmlPath),
      updatedAt: now,
    };
    void dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
      saveState: 'saved',
      lastSavedAt: now,
    }));
  },

  createFolder: (folderPath) => {
    const proj = get().activeProject;
    if (!proj) return;
    const clean = folderPath.replace(/^\/+|\/+$/g, '').trim();
    if (!clean || clean.includes('..') || proj.folders.includes(clean)) return;
    const updated: Project = {
      ...proj,
      folders: [...proj.folders, clean].sort(),
      updatedAt: Date.now(),
    };
    void dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  },

  renameFileOrFolder: (oldPath, newPath, isFolder) => {
    const proj = get().activeProject;
    if (!proj) return;
    const cleanNew = newPath.replace(/^\/+|\/+$/g, '').trim();
    if (!cleanNew || cleanNew.includes('..') || cleanNew === oldPath) return;

    const now = Date.now();
    let updatedFiles = proj.files;
    let updatedFolders = proj.folders;
    let updatedTabs = proj.openTabs;
    let activeFilePath = proj.activeFilePath;

    if (!isFolder) {
      if (proj.files.some((f) => f.path === cleanNew)) return;
      updatedFiles = proj.files.map((f) =>
        f.path === oldPath
          ? {
              ...f,
              path: cleanNew,
              name: cleanNew.split('/').pop() || cleanNew,
              language: detectLanguageFromPath(cleanNew),
              updatedAt: now,
            }
          : f
      );
      updatedTabs = proj.openTabs.map((t) => (t === oldPath ? cleanNew : t));
      if (activeFilePath === oldPath) activeFilePath = cleanNew;
    } else {
      const prefix = `${oldPath}/`;
      updatedFiles = proj.files.map((f) => {
        if (f.path.startsWith(prefix)) {
          const next = `${cleanNew}/${f.path.slice(prefix.length)}`;
          return { ...f, path: next, updatedAt: now };
        }
        return f;
      });
      updatedFolders = proj.folders.map((fld) =>
        fld === oldPath
          ? cleanNew
          : fld.startsWith(prefix)
            ? `${cleanNew}/${fld.slice(prefix.length)}`
            : fld
      );
      updatedTabs = proj.openTabs.map((t) =>
        t.startsWith(prefix) ? `${cleanNew}/${t.slice(prefix.length)}` : t
      );
      if (activeFilePath.startsWith(prefix)) {
        activeFilePath = `${cleanNew}/${activeFilePath.slice(prefix.length)}`;
      }
    }

    const updated: Project = {
      ...proj,
      files: updatedFiles,
      folders: updatedFolders,
      openTabs: updatedTabs,
      activeFilePath,
      runtimeMode: inferRuntimeMode(updatedFiles, proj.entryHtmlPath),
      updatedAt: now,
    };
    void dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  },

  duplicateFile: (filePath) => {
    const proj = get().activeProject;
    if (!proj) return;
    const src = proj.files.find((f) => f.path === filePath);
    if (!src) return;
    const dot = src.path.lastIndexOf('.');
    const base = dot > -1 ? src.path.slice(0, dot) : src.path;
    const ext = dot > -1 ? src.path.slice(dot) : '';
    let copyPath = `${base}-copy${ext}`;
    let counter = 2;
    while (proj.files.some((f) => f.path === copyPath)) {
      copyPath = `${base}-copy-${counter}${ext}`;
      counter += 1;
    }
    get().createFile(copyPath, src.content);
  },

  deleteFileOrFolder: (targetPath, isFolder) => {
    const proj = get().activeProject;
    if (!proj) return;
    const prefix = `${targetPath}/`;
    const updatedFiles = isFolder
      ? proj.files.filter((f) => !f.path.startsWith(prefix))
      : proj.files.filter((f) => f.path !== targetPath);
    const updatedFolders = isFolder
      ? proj.folders.filter((fld) => fld !== targetPath && !fld.startsWith(prefix))
      : proj.folders;
    const updatedTabs = isFolder
      ? proj.openTabs.filter((t) => !t.startsWith(prefix))
      : proj.openTabs.filter((t) => t !== targetPath);
    const activeFilePath = updatedTabs.includes(proj.activeFilePath)
      ? proj.activeFilePath
      : updatedTabs[0] || updatedFiles[0]?.path || '';

    const updated: Project = {
      ...proj,
      files: updatedFiles,
      folders: updatedFolders,
      openTabs: updatedTabs.length > 0 ? updatedTabs : activeFilePath ? [activeFilePath] : [],
      activeFilePath,
      runtimeMode: inferRuntimeMode(updatedFiles, proj.entryHtmlPath),
      updatedAt: Date.now(),
    };
    void dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
    }));
  },

  importFilesToActiveProject: async (incomingFiles) => {
    const proj = get().activeProject;
    if (!proj || incomingFiles.length === 0) return 0;
    const now = Date.now();
    const fileMap = new Map(proj.files.map((f) => [f.path, f]));
    const folderSet = new Set(proj.folders);
    let addedCount = 0;

    for (const item of incomingFiles) {
      const clean = item.path.replace(/^\/+/, '').trim();
      if (!clean || clean.includes('..')) continue;
      const parts = clean.split('/');
      for (let i = 1; i < parts.length; i++) {
        folderSet.add(parts.slice(0, i).join('/'));
      }
      const prev = fileMap.get(clean);
      fileMap.set(clean, {
        id: prev?.id || `file_${now}_${Math.random().toString(36).slice(2, 6)}`,
        name: parts[parts.length - 1],
        path: clean,
        content: item.content,
        language: detectLanguageFromPath(clean),
        updatedAt: now,
      });
      addedCount += 1;
    }

    if (addedCount === 0) return 0;
    const updatedFiles = Array.from(fileMap.values());
    const firstImported = incomingFiles[0]?.path.replace(/^\/+/, '').trim();
    const activeFilePath =
      firstImported && updatedFiles.some((f) => f.path === firstImported)
        ? firstImported
        : proj.activeFilePath;
    const openTabs = activeFilePath && !proj.openTabs.includes(activeFilePath)
      ? [...proj.openTabs, activeFilePath]
      : proj.openTabs;

    const updated: Project = {
      ...proj,
      files: updatedFiles,
      folders: Array.from(folderSet).sort(),
      openTabs,
      activeFilePath,
      runtimeMode: inferRuntimeMode(updatedFiles, proj.entryHtmlPath),
      updatedAt: now,
    };
    await dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
      saveState: 'saved',
      lastSavedAt: now,
    }));
    return addedCount;
  },

  applyFilesBatch: async (incomingFiles, description) => {
    const proj = get().activeProject;
    if (!proj || incomingFiles.length === 0) return;
    const now = Date.now();
    const fileMap = new Map(proj.files.map((f) => [f.path, f]));
    const folderSet = new Set(proj.folders);

    for (const item of incomingFiles) {
      const clean = item.path.replace(/^\/+/, '').trim();
      if (!clean || clean.includes('..')) continue;
      const parts = clean.split('/');
      for (let i = 1; i < parts.length; i++) {
        folderSet.add(parts.slice(0, i).join('/'));
      }
      const prev = fileMap.get(clean);
      fileMap.set(clean, {
        id: prev?.id || `file_${now}_${Math.random().toString(36).slice(2, 6)}`,
        name: parts[parts.length - 1],
        path: clean,
        content: item.content,
        language: detectLanguageFromPath(clean),
        updatedAt: now,
      });
    }

    const updatedFiles = Array.from(fileMap.values());
    const entryHtml =
      proj.entryHtmlPath ||
      updatedFiles.find((f) => f.path.toLowerCase() === 'index.html')?.path ||
      updatedFiles.find((f) => f.language === 'html')?.path;
    const firstNew = incomingFiles[0]?.path.replace(/^\/+/, '').trim();
    const activeFilePath =
      firstNew && updatedFiles.some((f) => f.path === firstNew)
        ? firstNew
        : proj.activeFilePath || updatedFiles[0]?.path || '';
    const openTabs = proj.openTabs.includes(activeFilePath)
      ? proj.openTabs
      : activeFilePath
        ? [...proj.openTabs, activeFilePath]
        : proj.openTabs;

    const updated: Project = {
      ...proj,
      description: description || proj.description,
      files: updatedFiles,
      folders: Array.from(folderSet).sort(),
      openTabs,
      activeFilePath,
      entryHtmlPath: entryHtml,
      runtimeMode: inferRuntimeMode(updatedFiles, entryHtml),
      updatedAt: now,
    };
    await dbSaveProject(updated);
    set((s) => ({
      activeProject: updated,
      projects: s.projects.map((p) => (p.id === updated.id ? updated : p)),
      previewNonce: s.previewNonce + 1,
      saveState: 'saved',
      lastSavedAt: now,
    }));
  },

  upsertExternalProject: async (project, switchToSection = 'playground') => {
    await dbSaveProject(project);
    set((s) => {
      const exists = s.projects.some((p) => p.id === project.id);
      return {
        projects: exists
          ? s.projects.map((p) => (p.id === project.id ? project : p))
          : [project, ...s.projects],
        activeProject: project,
        snapshots: [],
        consoleEntries: [],
        networkEntries: [],
        outputEntries: [],
        previewError: null,
        previewNonce: s.previewNonce + 1,
        activeSection: switchToSection,
        saveState: 'saved',
        lastSavedAt: project.updatedAt,
      };
    });
  },

  setIsRunning: (running, status) =>
    set({ isRunning: running, runtimeStatus: status ?? (running ? 'Running' : 'Idle') }),
  setPyodideProgress: (progress) => set({ pyodideProgress: progress }),
  bumpPreviewNonce: () => set((s) => ({ previewNonce: s.previewNonce + 1 })),
  setPreviewError: (err) => set({ previewError: err }),

  appendConsole: (entry) =>
    set((s) => ({
      consoleEntries: [
        ...s.consoleEntries.slice(-299),
        {
          ...entry,
          id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
        },
      ],
    })),
  clearConsole: () => set({ consoleEntries: [] }),

  setProblems: (problems) => set({ problems }),

  appendNetwork: (entry) =>
    set((s) => ({
      networkEntries: [...s.networkEntries.slice(-199), entry],
    })),
  clearNetwork: () => set({ networkEntries: [] }),

  appendOutput: (entry) =>
    set((s) => ({
      outputEntries: [
        ...s.outputEntries.slice(-499),
        {
          ...entry,
          id: `o_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
        },
      ],
    })),
  clearOutput: () => set({ outputEntries: [], outputImages: [], pendingInputPrompt: null }),
  appendOutputImage: (img) =>
    set((s) => ({
      outputImages: [
        ...s.outputImages.slice(-19),
        {
          ...img,
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
        },
      ],
    })),
  setPendingInputPrompt: (prompt) => set({ pendingInputPrompt: prompt }),
  setStdinQueue: (stdin) => set({ stdinQueue: stdin }),
  setInstalledPythonPackages: (pkgs) => set({ installedPythonPackages: pkgs }),
  setPythonPkgStatus: (status) =>
    set((s) => ({ pythonPkgStatus: { ...s.pythonPkgStatus, ...status } })),
  recordExecution: (entry) =>
    set((s) => ({
      executionHistory: [
        {
          ...entry,
          id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
        },
        ...s.executionHistory.slice(0, 49),
      ],
    })),
  clearExecutionHistory: () => set({ executionHistory: [] }),

  updateSettings: async (partial) => {
    const next = { ...get().settings, ...partial };
    applyThemeClass(next.theme);
    await dbSaveSettings(next);
    set({ settings: next });
  },
}));

export function getActiveFileRuntimeInfo(file: ProjectFile | undefined) {
  if (!file) return null;
  return LANGUAGE_REGISTRY[file.language];
}
