import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Copy,
  Eye,
  FilePlus,
  ImagePlus,
  Layers,
  LayoutGrid,
  Monitor,
  Palette,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
} from 'lucide-react';
import { bundleWebProject } from '../lib/bundler';
import {
  createSectionPreset,
  parseProjectToVisualDocument,
  serializeVisualDocumentToFiles,
  type VisualDocument,
  type VisualSection,
  type VisualSectionType,
} from '../lib/visualModel';
import { useIdeStore } from '../store/useIdeStore';

type LeftTab = 'pages' | 'layers' | 'components' | 'assets';

const COMPONENT_PALETTE: Array<{ type: VisualSectionType; name: string; summary: string }> = [
  { type: 'navbar', name: 'Navbar', summary: 'Brand title, navigation links, and CTA' },
  { type: 'hero', name: 'Hero Banner', summary: 'Headline, subtext, primary CTA, optional media' },
  { type: 'features', name: 'Features Grid', summary: 'Responsive multi-column feature cards' },
  { type: 'pricing', name: 'Pricing Tiers', summary: 'Comparison cards with transparent prices' },
  { type: 'testimonials', name: 'Testimonials', summary: 'Attributable customer quotes' },
  { type: 'cta', name: 'Call to Action', summary: 'Focused conversion banner' },
  { type: 'contact', name: 'Contact Form', summary: 'Accessible email and message form' },
  { type: 'footer', name: 'Footer', summary: 'Brand lockup and footer navigation' },
];

export const VisualBuilderView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const createFile = useIdeStore((s) => s.createFile);
  const saveCurrentProject = useIdeStore((s) => s.saveCurrentProject);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);

  const [doc, setDoc] = useState<VisualDocument>(() =>
    activeProject
      ? parseProjectToVisualDocument(activeProject)
      : parseProjectToVisualDocument({
          id: 'tmp',
          name: 'Visual Site',
          description: '',
          templateId: 'blank-html',
          createdAt: 0,
          updatedAt: 0,
          files: [],
          folders: [],
          openTabs: [],
          activeFilePath: '',
          runtimeMode: 'web',
        })
  );
  const [undoStack, setUndoStack] = useState<VisualDocument[]>([]);
  const [redoStack, setRedoStack] = useState<VisualDocument[]>([]);
  const [leftTab, setLeftTab] = useState<LeftTab>('layers');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [rightTab, setRightTab] = useState<'element' | 'theme'>('element');
  const [newPageName, setNewPageName] = useState('');
  const [assets, setAssets] = useState<Array<{ name: string; url: string }>>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const projectIdRef = useRef<string | undefined>(activeProject?.id);

  // Sync from project when switching projects
  useEffect(() => {
    if (!activeProject) return;
    if (projectIdRef.current !== activeProject.id) {
      projectIdRef.current = activeProject.id;
      const parsed = parseProjectToVisualDocument(activeProject);
      setDoc(parsed);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedSectionId(parsed.pages[0]?.sections[0]?.id || '');
    }
  }, [activeProject]);

  const activePage = doc.pages.find((p) => p.id === doc.activePageId) || doc.pages[0];
  const selectedSection =
    activePage?.sections.find((s) => s.id === selectedSectionId) || activePage?.sections[0];

  const commitDocument = (nextDoc: VisualDocument) => {
    setUndoStack((u) => [...u.slice(-24), doc]);
    setRedoStack([]);
    setDoc(nextDoc);

    // Synchronize directly to the single underlying project files
    const generatedFiles = serializeVisualDocumentToFiles(nextDoc);
    const currentFiles = useIdeStore.getState().activeProject?.files ?? [];
    for (const gf of generatedFiles) {
      if (currentFiles.some((f) => f.path === gf.path)) {
        updateFileContent(gf.path, gf.content);
      } else {
        createFile(gf.path, gf.content);
      }
    }
  };

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setRedoStack((r) => [...r, doc]);
    setUndoStack((u) => u.slice(0, -1));
    setDoc(prev);
    for (const gf of serializeVisualDocumentToFiles(prev)) {
      updateFileContent(gf.path, gf.content);
    }
  };

  const handleRedo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setUndoStack((u) => [...u, doc]);
    setRedoStack((r) => r.slice(0, -1));
    setDoc(next);
    for (const gf of serializeVisualDocumentToFiles(next)) {
      updateFileContent(gf.path, gf.content);
    }
  };

  const updateSelectedSection = (updater: (sec: VisualSection) => VisualSection) => {
    if (!activePage || !selectedSection) return;
    const nextDoc: VisualDocument = {
      ...doc,
      pages: doc.pages.map((p) =>
        p.id === activePage.id
          ? {
              ...p,
              sections: p.sections.map((s) => (s.id === selectedSection.id ? updater(s) : s)),
            }
          : p
      ),
    };
    commitDocument(nextDoc);
  };

  const addSection = (type: VisualSectionType) => {
    if (!activePage) return;
    const newSec = createSectionPreset(type);
    const nextDoc: VisualDocument = {
      ...doc,
      pages: doc.pages.map((p) =>
        p.id === activePage.id ? { ...p, sections: [...p.sections, newSec] } : p
      ),
    };
    commitDocument(nextDoc);
    setSelectedSectionId(newSec.id);
  };

  const moveSection = (fromIdx: number, toIdx: number) => {
    if (!activePage || toIdx < 0 || toIdx >= activePage.sections.length || fromIdx === toIdx) return;
    const nextSections = [...activePage.sections];
    const [moved] = nextSections.splice(fromIdx, 1);
    nextSections.splice(toIdx, 0, moved);
    commitDocument({
      ...doc,
      pages: doc.pages.map((p) =>
        p.id === activePage.id ? { ...p, sections: nextSections } : p
      ),
    });
  };

  const duplicateSection = (sec: VisualSection) => {
    if (!activePage) return;
    const copy: VisualSection = {
      ...sec,
      id: `sec_${sec.type}_${Math.random().toString(36).slice(2, 7)}`,
      label: `${sec.label} Copy`,
      items: sec.items.map((it) => ({ ...it })),
      styles: { ...sec.styles },
    };
    const idx = activePage.sections.findIndex((s) => s.id === sec.id);
    const nextSections = [...activePage.sections];
    nextSections.splice(idx + 1, 0, copy);
    commitDocument({
      ...doc,
      pages: doc.pages.map((p) =>
        p.id === activePage.id ? { ...p, sections: nextSections } : p
      ),
    });
    setSelectedSectionId(copy.id);
  };

  const deleteSection = (secId: string) => {
    if (!activePage || activePage.sections.length <= 1) return;
    const nextSections = activePage.sections.filter((s) => s.id !== secId);
    commitDocument({
      ...doc,
      pages: doc.pages.map((p) =>
        p.id === activePage.id ? { ...p, sections: nextSections } : p
      ),
    });
    setSelectedSectionId(nextSections[0]?.id || '');
  };

  const handleAddPage = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newPageName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    if (!raw) return;
    const filePath = raw.endsWith('.html') ? raw : `${raw}.html`;
    if (doc.pages.some((p) => p.filePath === filePath)) return;

    const newPage = {
      id: `page_${Date.now()}`,
      filePath,
      title: newPageName.trim(),
      sections: [
        createSectionPreset('navbar'),
        createSectionPreset('hero'),
        createSectionPreset('footer'),
      ],
    };
    commitDocument({
      ...doc,
      pages: [...doc.pages, newPage],
      activePageId: newPage.id,
    });
    setNewPageName('');
  };

  const handleAssetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAssets((prev) => [...prev, { name: file.name, url: reader.result as string }]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Live sandbox preview for the active visual page
  const previewSrcDoc = useMemo(() => {
    if (!activeProject) return '';
    const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const tempProject = {
      ...activeProject,
      entryHtmlPath: activePage?.filePath || 'index.html',
    };
    return bundleWebProject(tempProject, 'visual_preview', originUrl).srcDoc;
  }, [activeProject, activePage?.filePath]);

  const canvasWidth =
    viewport === 'mobile' ? '375px' : viewport === 'tablet' ? '768px' : '100%';

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50 dark:bg-[#050B16]">
      {/* Top Visual Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Visual Builder
          </span>
          <span className="text-xs text-slate-500 dark:text-[#718096]">
            · {activePage?.filePath}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo visual change"
            className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs disabled:opacity-40 dark:border-[#1E2D45]"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo visual change"
            className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs disabled:opacity-40 dark:border-[#1E2D45]"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 flex items-center rounded-lg border border-slate-200 p-0.5 dark:border-[#1E2D45]">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-label="Mobile canvas"
              className={`rounded p-1 ${viewport === 'mobile' ? 'bg-cyan-600 text-white' : 'text-slate-500'}`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              aria-label="Tablet canvas"
              className={`rounded p-1 ${viewport === 'tablet' ? 'bg-cyan-600 text-white' : 'text-slate-500'}`}
            >
              <Tablet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-label="Desktop canvas"
              className={`rounded p-1 ${viewport === 'desktop' ? 'bg-cyan-600 text-white' : 'text-slate-500'}`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void saveCurrentProject('Visual Builder save')}
            className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium dark:border-[#1E2D45]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activePage) setActiveFile(activePage.filePath);
              setActiveSection('playground');
            }}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Edit Code</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('deployments')}
            className="flex h-8 items-center gap-1 rounded-lg border border-cyan-500/40 px-3 text-xs font-medium text-cyan-700 hover:bg-cyan-500/10 dark:text-cyan-300"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Publish</span>
          </button>
        </div>
      </div>

      {/* 3-Column Builder Layout */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Panel: Pages, Layers, Components, Assets */}
        <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-72 lg:border-r lg:border-b-0 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-[#1E2D45]">
            {(
              [
                { id: 'layers', label: 'Layers', icon: Layers },
                { id: 'components', label: 'Blocks', icon: LayoutGrid },
                { id: 'pages', label: 'Pages', icon: FilePlus },
                { id: 'assets', label: 'Assets', icon: ImagePlus },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeftTab(tab.id)}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                    leftTab === tab.id
                      ? 'border-b-2 border-cyan-500 text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-500 dark:text-[#A8B6C8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {leftTab === 'layers' && activePage && (
              <div className="space-y-1.5">
                {activePage.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDraggedIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedIndex !== null) moveSection(draggedIndex, idx);
                      setDraggedIndex(null);
                    }}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs ${
                      selectedSection?.id === sec.id
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                        : 'border-slate-200 bg-slate-50 dark:border-[#1E2D45] dark:bg-[#050B16]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSectionId(sec.id)}
                      className="min-w-0 flex-1 truncate text-left font-medium"
                    >
                      {sec.label}
                    </button>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, idx - 1)}
                        disabled={idx === 0}
                        aria-label="Move section up"
                        className="rounded p-1 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-[#101D30]"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, idx + 1)}
                        disabled={idx === activePage.sections.length - 1}
                        aria-label="Move section down"
                        className="rounded p-1 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-[#101D30]"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSection(sec)}
                        aria-label="Duplicate section"
                        className="rounded p-1 hover:bg-slate-200 dark:hover:bg-[#101D30]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSection(sec.id)}
                        disabled={activePage.sections.length <= 1}
                        aria-label="Delete section"
                        className="rounded p-1 text-rose-500 hover:bg-rose-500/10 disabled:opacity-30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {leftTab === 'components' && (
              <div className="grid gap-2">
                {COMPONENT_PALETTE.map((comp) => (
                  <button
                    key={comp.type}
                    type="button"
                    onClick={() => addSection(comp.type)}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-left transition-colors hover:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">
                      + {comp.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#718096]">
                      {comp.summary}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'pages' && (
              <div className="space-y-3">
                <form onSubmit={handleAddPage} className="flex gap-1.5">
                  <input
                    value={newPageName}
                    onChange={(e) => setNewPageName(e.target.value)}
                    placeholder="e.g. about"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Add
                  </button>
                </form>
                <div className="space-y-1">
                  {doc.pages.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setDoc({ ...doc, activePageId: p.id })}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs ${
                        p.id === doc.activePageId
                          ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                          : 'hover:bg-slate-100 dark:hover:bg-[#101D30]'
                      }`}
                    >
                      <span>{p.title}</span>
                      <span className="font-mono text-[11px] opacity-75">{p.filePath}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'assets' && (
              <div className="space-y-3">
                <input
                  ref={fileUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAssetUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileUploadRef.current?.click()}
                  className="w-full rounded-lg border border-dashed border-cyan-500/50 py-3 text-xs font-medium text-cyan-700 hover:bg-cyan-500/5 dark:text-cyan-300"
                >
                  Upload Image (max 1 MB)
                </button>
                {assets.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-[#718096]">
                    Uploaded images can be inserted into Hero sections.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {assets.map((asset, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          updateSelectedSection((s) => ({ ...s, imageUrl: asset.url }))
                        }
                        className="overflow-hidden rounded-lg border border-slate-200 p-1 text-left dark:border-[#1E2D45]"
                      >
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="h-16 w-full rounded object-cover"
                        />
                        <div className="mt-1 truncate text-[10px]">{asset.name}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Center: Live Interactive Canvas */}
        <div className="min-h-[360px] flex-1 overflow-auto bg-slate-200/70 p-4 dark:bg-[#030712]">
          <div className="mx-auto flex flex-col gap-3" style={{ width: canvasWidth, maxWidth: '100%' }}>
            {/* Interactive Section Selector Strip */}
            {activePage && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
                <span className="text-slate-500 dark:text-[#718096]">Select section:</span>
                {activePage.sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      selectedSection?.id === sec.id
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#101D30] dark:text-[#A8B6C8]'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg dark:border-[#1E2D45]">
              <iframe
                title="Visual Builder Live Canvas"
                srcDoc={previewSrcDoc}
                sandbox="allow-scripts allow-forms allow-modals"
                className="h-[560px] w-full border-0 bg-white"
              />
            </div>
          </div>
        </div>

        {/* Right Panel: Properties & Design System */}
        <aside className="w-full shrink-0 border-t border-slate-200 bg-white lg:w-80 lg:border-t-0 lg:border-l dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="grid grid-cols-2 border-b border-slate-200 dark:border-[#1E2D45]">
            <button
              type="button"
              onClick={() => setRightTab('element')}
              className={`py-2.5 text-xs font-medium ${
                rightTab === 'element'
                  ? 'border-b-2 border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'text-slate-500 dark:text-[#A8B6C8]'
              }`}
            >
              Section Properties
            </button>
            <button
              type="button"
              onClick={() => setRightTab('theme')}
              className={`flex items-center justify-center gap-1 py-2.5 text-xs font-medium ${
                rightTab === 'theme'
                  ? 'border-b-2 border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'text-slate-500 dark:text-[#A8B6C8]'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Design System</span>
            </button>
          </div>

          <div className="max-h-[600px] overflow-y-auto p-4">
            {rightTab === 'element' && selectedSection ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium">Heading</label>
                  <input
                    value={selectedSection.heading}
                    onChange={(e) =>
                      updateSelectedSection((s) => ({ ...s, heading: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium">Subheading / Eyebrow</label>
                  <input
                    value={selectedSection.subheading}
                    onChange={(e) =>
                      updateSelectedSection((s) => ({ ...s, subheading: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium">Body Copy</label>
                  <textarea
                    rows={3}
                    value={selectedSection.body}
                    onChange={(e) =>
                      updateSelectedSection((s) => ({ ...s, body: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium">Button Text</label>
                    <input
                      value={selectedSection.buttonText}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({ ...s, buttonText: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">Button Link</label>
                    <input
                      value={selectedSection.buttonHref}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({ ...s, buttonHref: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div>
                    <label className="mb-1 block text-[11px]">Background</label>
                    <input
                      type="color"
                      value={selectedSection.styles.backgroundColor}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({
                          ...s,
                          styles: { ...s.styles, backgroundColor: e.target.value },
                        }))
                      }
                      className="h-8 w-full rounded border-0 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]">Text</label>
                    <input
                      type="color"
                      value={selectedSection.styles.textColor}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({
                          ...s,
                          styles: { ...s.styles, textColor: e.target.value },
                        }))
                      }
                      className="h-8 w-full rounded border-0 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]">Accent</label>
                    <input
                      type="color"
                      value={selectedSection.styles.accentColor}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({
                          ...s,
                          styles: { ...s.styles, accentColor: e.target.value },
                        }))
                      }
                      className="h-8 w-full rounded border-0 bg-transparent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px]">Padding Y (px)</label>
                    <input
                      type="number"
                      min={8}
                      max={140}
                      value={selectedSection.styles.paddingY}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({
                          ...s,
                          styles: { ...s.styles, paddingY: Number(e.target.value) || 32 },
                        }))
                      }
                      className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]">Alignment</label>
                    <select
                      value={selectedSection.styles.align}
                      onChange={(e) =>
                        updateSelectedSection((s) => ({
                          ...s,
                          styles: { ...s.styles, align: e.target.value as 'left' | 'center' },
                        }))
                      }
                      className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 dark:border-[#1E2D45] dark:bg-[#050B16]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium">Canvas Background</label>
                  <input
                    type="color"
                    value={doc.theme.background}
                    onChange={(e) =>
                      commitDocument({ ...doc, theme: { ...doc.theme, background: e.target.value } })
                    }
                    className="h-9 w-full rounded border-0 bg-transparent"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Card Surface</label>
                  <input
                    type="color"
                    value={doc.theme.surface}
                    onChange={(e) =>
                      commitDocument({ ...doc, theme: { ...doc.theme, surface: e.target.value } })
                    }
                    className="h-9 w-full rounded border-0 bg-transparent"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Primary Accent</label>
                  <input
                    type="color"
                    value={doc.theme.accent}
                    onChange={(e) =>
                      commitDocument({ ...doc, theme: { ...doc.theme, accent: e.target.value } })
                    }
                    className="h-9 w-full rounded border-0 bg-transparent"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Border Radius ({doc.theme.radius}px)</label>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={doc.theme.radius}
                    onChange={(e) =>
                      commitDocument({
                        ...doc,
                        theme: { ...doc.theme, radius: Number(e.target.value) },
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
