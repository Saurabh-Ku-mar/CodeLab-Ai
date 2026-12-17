import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  History,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useIdeStore } from '../store/useIdeStore';

export const FileSidebar: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const snapshots = useIdeStore((s) => s.snapshots);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);
  const createFile = useIdeStore((s) => s.createFile);
  const createFolder = useIdeStore((s) => s.createFolder);
  const renameFileOrFolder = useIdeStore((s) => s.renameFileOrFolder);
  const duplicateFile = useIdeStore((s) => s.duplicateFile);
  const deleteFileOrFolder = useIdeStore((s) => s.deleteFileOrFolder);
  const saveCurrentProject = useIdeStore((s) => s.saveCurrentProject);
  const restoreSnapshot = useIdeStore((s) => s.restoreSnapshot);
  const importFilesToActiveProject = useIdeStore((s) => s.importFilesToActiveProject);

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [newEntryMode, setNewEntryMode] = useState<'file' | 'folder' | null>(null);
  const [newEntryName, setNewEntryName] = useState('');
  const [renamingPath, setRenamingPath] = useState<{ path: string; isFolder: boolean } | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const uploadInputRef = React.useRef<HTMLInputElement | null>(null);

  const filteredFiles = useMemo(() => {
    if (!activeProject) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? activeProject.files.filter((f) => f.path.toLowerCase().includes(q))
      : activeProject.files;
    return [...list].sort((a, b) => a.path.localeCompare(b.path));
  }, [activeProject, searchQuery]);

  if (!activeProject) return null;

  const toggleFolder = (folder: string) => {
    setExpandedFolders((prev) => ({ ...prev, [folder]: !(prev[folder] ?? true) }));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEntryName.trim();
    if (!clean) return;
    if (newEntryMode === 'file') {
      createFile(clean, '');
    } else if (newEntryMode === 'folder') {
      createFolder(clean);
    }
    setNewEntryName('');
    setNewEntryMode(null);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingPath) return;
    renameFileOrFolder(renamingPath.path, renameValue, renamingPath.isFolder);
    setRenamingPath(null);
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const imported: Array<{ path: string; content: string }> = [];
    for (const file of Array.from(fileList).slice(0, 25)) {
      if (file.size > 1_000_000) continue;
      const text = await file.text();
      if (text.includes('\0')) continue;
      const safeName = file.name.replace(/^\/+/, '').replace(/\.\./g, '');
      if (safeName) {
        imported.push({ path: safeName, content: text });
      }
    }
    e.target.value = '';

    if (imported.length > 0) {
      const count = await importFilesToActiveProject(imported);
      setUploadNotice(`Added ${count} file${count === 1 ? '' : 's'}`);
    } else {
      setUploadNotice('Skipped binary or oversized files (>1 MB)');
    }
    setTimeout(() => setUploadNotice(null), 2800);
  };

  const rootFiles = filteredFiles.filter((f) => !f.path.includes('/'));
  const folders = searchQuery
    ? []
    : [...activeProject.folders].filter((fld) => !fld.includes('/')).sort();

  const renderFolder = (folderPath: string, depth = 0) => {
    const isExpanded = expandedFolders[folderPath] ?? true;
    const childFolders = activeProject.folders
      .filter((f) => f.startsWith(`${folderPath}/`) && !f.slice(folderPath.length + 1).includes('/'))
      .sort();
    const childFiles = filteredFiles.filter(
      (f) => f.path.startsWith(`${folderPath}/`) && !f.path.slice(folderPath.length + 1).includes('/')
    );
    const name = folderPath.split('/').pop() || folderPath;

    return (
      <div key={folderPath}>
        <div
          className="group flex items-center justify-between rounded-md px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-200/60 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          style={{ paddingLeft: `${8 + depth * 12}px` }}
        >
          <button
            type="button"
            onClick={() => toggleFolder(folderPath)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            )}
            {isExpanded ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
            )}
            <span className="truncate font-medium">{name}</span>
          </button>

          <div className="hidden items-center gap-0.5 group-hover:flex">
            <button
              type="button"
              onClick={() => {
                setNewEntryMode('file');
                setNewEntryName(`${folderPath}/`);
              }}
              title="New file inside folder"
              className="rounded p-1 hover:bg-slate-300/60 dark:hover:bg-[#1E2D45]"
            >
              <FilePlus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRenamingPath({ path: folderPath, isFolder: true });
                setRenameValue(folderPath);
              }}
              title="Rename folder"
              className="rounded p-1 hover:bg-slate-300/60 dark:hover:bg-[#1E2D45]"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => deleteFileOrFolder(folderPath, true)}
              title="Delete folder"
              className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div>
            {childFolders.map((cf) => renderFolder(cf, depth + 1))}
            {childFiles.map((file) => renderFileRow(file.path, file.name, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const renderFileRow = (filePath: string, fileName: string, depth = 0) => {
    const isActive = activeProject.activeFilePath === filePath;
    if (renamingPath && !renamingPath.isFolder && renamingPath.path === filePath) {
      return (
        <form key={filePath} onSubmit={handleRenameSubmit} className="px-2 py-1">
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => setRenamingPath(null)}
            className="w-full rounded border border-cyan-500 bg-white px-2 py-1 text-xs text-slate-900 outline-none dark:bg-[#050B16] dark:text-[#F1F5F9]"
          />
        </form>
      );
    }

    return (
      <div
        key={filePath}
        className={`group flex items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors ${
          isActive
            ? 'bg-cyan-500/10 font-medium text-cyan-700 dark:bg-[#101D30] dark:text-cyan-300'
            : 'text-slate-700 hover:bg-slate-200/60 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]/70'
        }`}
        style={{ paddingLeft: `${8 + depth * 12}px` }}
      >
        <button
          type="button"
          onClick={() => setActiveFile(filePath)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-cyan-400/80" />
          <span className="truncate">{searchQuery ? filePath : fileName}</span>
        </button>

        <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
          <button
            type="button"
            onClick={() => {
              setRenamingPath({ path: filePath, isFolder: false });
              setRenameValue(filePath);
            }}
            title="Rename file"
            className="rounded p-1 hover:bg-slate-300/60 dark:hover:bg-[#1E2D45]"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => duplicateFile(filePath)}
            title="Duplicate file"
            className="rounded p-1 hover:bg-slate-300/60 dark:hover:bg-[#1E2D45]"
          >
            <Copy className="h-3 w-3" />
          </button>
          {activeProject.files.length > 1 && (
            <button
              type="button"
              onClick={() => deleteFileOrFolder(filePath, false)}
              title="Delete file"
              className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <aside className="flex h-full flex-col border-r border-slate-200 bg-slate-50 dark:border-[#1E2D45] dark:bg-[#091426]">
      {/* Explorer Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-[#1E2D45]">
        <span className="text-xs font-semibold text-slate-700 dark:text-[#F1F5F9]">Files</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setNewEntryMode('file');
              setNewEntryName('');
            }}
            title="New File"
            className="rounded p-1.5 text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <FilePlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setNewEntryMode('folder');
              setNewEntryName('');
            }}
            title="New Folder"
            className="rounded p-1.5 text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            title="Upload .py, requirements.txt, or project files"
            className="rounded p-1.5 text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            multiple
            accept=".py,.txt,.md,.json,.csv,.html,.css,.scss,.js,.ts,.jsx,.tsx,.yml,.yaml,.sql,.sh,.xml"
            onChange={(e) => void handleUploadFiles(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            title="Local Version History"
            className={`rounded p-1.5 transition-colors ${
              showHistory
                ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                : 'text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {uploadNotice && (
        <div className="border-b border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-[11px] text-cyan-700 dark:text-cyan-300">
          {uploadNotice}
        </div>
      )}

      {/* File search */}
      <div className="border-b border-slate-200 p-2 dark:border-[#1E2D45]">
        <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 dark:border-[#1E2D45] dark:bg-[#050B16]">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter files..."
            aria-label="Filter project files"
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#718096]"
          />
        </div>
      </div>

      {/* New File / Folder Input */}
      {newEntryMode && (
        <form onSubmit={handleCreateSubmit} className="border-b border-slate-200 p-2 dark:border-[#1E2D45]">
          <input
            autoFocus
            value={newEntryName}
            onChange={(e) => setNewEntryName(e.target.value)}
            placeholder={newEntryMode === 'file' ? 'e.g. src/utils.ts' : 'e.g. components'}
            className="w-full rounded border border-cyan-500 bg-white px-2 py-1 text-xs text-slate-900 outline-none dark:bg-[#050B16] dark:text-[#F1F5F9]"
          />
          <div className="mt-1.5 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setNewEntryMode(null)}
              className="rounded px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-200 dark:hover:bg-[#101D30]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded bg-cyan-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-cyan-500"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {/* Rename folder input */}
      {renamingPath?.isFolder && (
        <form onSubmit={handleRenameSubmit} className="border-b border-slate-200 p-2 dark:border-[#1E2D45]">
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => setRenamingPath(null)}
            className="w-full rounded border border-cyan-500 bg-white px-2 py-1 text-xs text-slate-900 outline-none dark:bg-[#050B16] dark:text-[#F1F5F9]"
          />
        </form>
      )}

      {/* File Tree or Local Version History */}
      {!showHistory ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {folders.map((folder) => renderFolder(folder, 0))}
          {(searchQuery ? filteredFiles : rootFiles).map((file) =>
            renderFileRow(file.path, file.name, 0)
          )}
          {filteredFiles.length === 0 && (
            <p className="px-2 py-4 text-center text-xs text-slate-500 dark:text-[#718096]">
              No matching files
            </p>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-[#F1F5F9]">Local Snapshots</span>
            <button
              type="button"
              onClick={() => void saveCurrentProject(`Snapshot ${new Date().toLocaleTimeString()}`)}
              className="rounded bg-cyan-600 px-2 py-1 text-xs font-medium text-white hover:bg-cyan-500"
            >
              Save Point
            </button>
          </div>
          {snapshots.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500 dark:text-[#718096]">
              No saved snapshots yet. Click Save Point or press Ctrl/Cmd+S to record a local restore point.
            </p>
          ) : (
            <div className="space-y-1.5">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex items-center justify-between rounded-md border border-slate-200 bg-white p-2 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-800 dark:text-[#F1F5F9]">{snap.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-[#718096]">
                      {new Date(snap.createdAt).toLocaleString()} · {snap.files.length} files
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void restoreSnapshot(snap.id)}
                    title="Restore this snapshot"
                    className="ml-2 flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs text-cyan-600 hover:bg-cyan-500/10 dark:text-cyan-400"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restore</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
