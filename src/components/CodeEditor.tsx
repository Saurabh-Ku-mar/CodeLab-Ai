import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
  defaultHighlightStyle,
} from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap, autocompletion } from '@codemirror/autocomplete';
import { openSearchPanel, searchKeymap, search } from '@codemirror/search';
import { oneDark } from '@codemirror/theme-one-dark';
import { FileCode2, Search, Sparkles, Wand2, X } from 'lucide-react';
import { ALL_LANGUAGES, getCodeMirrorLanguageExtension, LANGUAGE_REGISTRY } from '../lib/languages';
import { formatCode } from '../lib/formatter';
import { useIdeStore } from '../store/useIdeStore';
import type { SupportedLanguage } from '../types/ide';

const LazyMonacoCodeEditor = lazy(() => import('./MonacoCodeEditor'));

const darkThemeExtension = [
  oneDark,
  EditorView.theme(
    {
      '&': { backgroundColor: '#050B16', color: '#F1F5F9' },
      '.cm-gutters': {
        backgroundColor: '#070F1E',
        color: '#64748B',
        borderRight: '1px solid #16233A',
      },
      '.cm-activeLineGutter': { backgroundColor: '#0F1C31', color: '#22D3EE' },
      '.cm-activeLine': { backgroundColor: 'rgba(34, 211, 238, 0.05)' },
      '.cm-cursor': { borderLeftColor: '#22D3EE' },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
        backgroundColor: 'rgba(34, 211, 238, 0.18)',
      },
    },
    { dark: true }
  ),
];

const lightThemeExtension = [
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  EditorView.theme(
    {
      '&': { backgroundColor: '#FFFFFF', color: '#0F172A' },
      '.cm-gutters': {
        backgroundColor: '#F8FAFC',
        color: '#64748B',
        borderRight: '1px solid #E2E8F0',
      },
      '.cm-activeLineGutter': { backgroundColor: '#EFF6FF', color: '#0891B2' },
      '.cm-activeLine': { backgroundColor: 'rgba(8, 145, 178, 0.05)' },
      '.cm-cursor': { borderLeftColor: '#0891B2' },
    },
    { dark: false }
  ),
];

interface CodeEditorProps {
  onRunRequested: () => void;
  onOpenAiAssist?: () => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({ onRunRequested, onOpenAiAssist }) => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const settings = useIdeStore((s) => s.settings);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);
  const closeTab = useIdeStore((s) => s.closeTab);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const updateFileLanguage = useIdeStore((s) => s.updateFileLanguage);
  const saveCurrentProject = useIdeStore((s) => s.saveCurrentProject);
  const registerEditorCommands = useIdeStore((s) => s.registerEditorCommands);
  const updateSettings = useIdeStore((s) => s.updateSettings);

  const activeFile = activeProject?.files.find((f) => f.path === activeProject.activeFilePath);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartment = useRef(new Compartment());
  const themeCompartment = useRef(new Compartment());
  const configCompartment = useRef(new Compartment());

  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const activePathRef = useRef<string | undefined>(activeFile?.path);
  const suppressUpdateRef = useRef(false);

  activePathRef.current = activeFile?.path;

  useEffect(() => {
    if (settings.editorEngine !== 'codemirror') return;
    if (!containerRef.current) return;

    const initialDoc = activeFile?.content ?? '';
    const state = EditorState.create({
      doc: initialDoc,
      extensions: [
        history(),
        bracketMatching(),
        closeBrackets(),
        indentOnInput(),
        foldGutter(),
        autocompletion(),
        search({ top: true }),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          indentWithTab,
          {
            key: 'Mod-s',
            run: () => {
              void saveCurrentProject('Manual save');
              return true;
            },
          },
          {
            key: 'Mod-Enter',
            run: () => {
              onRunRequested();
              return true;
            },
          },
        ]),
        langCompartment.current.of(
          activeFile ? getCodeMirrorLanguageExtension(activeFile.language) : []
        ),
        themeCompartment.current.of(
          settings.theme === 'dark' ? darkThemeExtension : lightThemeExtension
        ),
        configCompartment.current.of([
          settings.lineNumbers ? lineNumbers() : [],
          settings.wordWrap ? EditorView.lineWrapping : [],
          indentUnit.of(' '.repeat(settings.tabSize)),
          EditorView.theme({
            '&': { fontSize: `${settings.fontSize}px` },
          }),
        ]),
        EditorView.updateListener.of((update) => {
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const lineObj = update.state.doc.lineAt(head);
            setCursorPos({ line: lineObj.number, col: head - lineObj.from + 1 });
          }
          if (update.docChanged && !suppressUpdateRef.current && activePathRef.current) {
            updateFileContent(activePathRef.current, update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;

    registerEditorCommands({
      undo: () => undo(view),
      redo: () => redo(view),
      getSelection: () => {
        const { from, to } = view.state.selection.main;
        return view.state.sliceDoc(from, to);
      },
      insertOrReplace: (content: string) => {
        if (!activePathRef.current) return;
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: content },
        });
      },
    });

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Initialize editor instance when CodeMirror engine is active
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.editorEngine]);

  // Sync active file switch & external edits (e.g. AI patch or Format)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeFile) return;

    const currentDoc = view.state.doc.toString();
    if (currentDoc !== activeFile.content) {
      suppressUpdateRef.current = true;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: activeFile.content },
      });
      suppressUpdateRef.current = false;
    }

    view.dispatch({
      effects: langCompartment.current.reconfigure(
        getCodeMirrorLanguageExtension(activeFile.language)
      ),
    });
  }, [activeFile?.path, activeFile?.language, activeFile?.content]);

  // Sync theme & editor settings
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        themeCompartment.current.reconfigure(
          settings.theme === 'dark' ? darkThemeExtension : lightThemeExtension
        ),
        configCompartment.current.reconfigure([
          settings.lineNumbers ? lineNumbers() : [],
          settings.wordWrap ? EditorView.lineWrapping : [],
          indentUnit.of(' '.repeat(settings.tabSize)),
          EditorView.theme({
            '&': { fontSize: `${settings.fontSize}px` },
          }),
        ]),
      ],
    });
  }, [settings]);

  const handleFormat = () => {
    if (!activeFile) return;
    try {
      const formatted = formatCode(activeFile.content, activeFile.language, settings.tabSize);
      updateFileContent(activeFile.path, formatted);
    } catch {
      // Ignore formatting errors on invalid JSON; problems panel shows exact syntax issue
    }
  };

  const langMeta = activeFile ? LANGUAGE_REGISTRY[activeFile.language] : null;

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#050B16]">
      {/* Multi-file tab bar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-2 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1">
          {activeProject?.openTabs.map((tabPath) => {
            const file = activeProject.files.find((f) => f.path === tabPath);
            if (!file) return null;
            const isActive = tabPath === activeProject.activeFilePath;
            return (
              <div
                key={tabPath}
                className={`group flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200 dark:bg-[#101D30] dark:text-cyan-300 dark:ring-[#22D3EE]/30'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]/60 dark:hover:text-[#F1F5F9]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFile(tabPath)}
                  className="flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
                  <span className="max-w-[140px] truncate">{file.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => closeTab(tabPath)}
                  aria-label={`Close ${file.name}`}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-[#1E2D45] dark:hover:text-slate-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Editor quick controls */}
        {activeFile && (
          <div className="ml-2 flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => viewRef.current && openSearchPanel(viewRef.current)}
              title="Find & Replace (Ctrl/Cmd + F)"
              className="flex h-7 items-center gap-1 rounded px-2 text-xs text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Find</span>
            </button>
            {langMeta?.formattable && (
              <button
                type="button"
                onClick={handleFormat}
                title="Format Code"
                className="flex h-7 items-center gap-1 rounded px-2 text-xs text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Format</span>
              </button>
            )}
            {onOpenAiAssist && (
              <button
                type="button"
                onClick={onOpenAiAssist}
                title="Open AI Assistant for this file"
                className="flex h-7 items-center gap-1 rounded px-2 text-xs text-cyan-700 hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-500/10"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Ask AI</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Editor mount surface (CodeMirror 6 default, optional Monaco) */}
      {activeFile ? (
        settings.editorEngine === 'monaco' ? (
          <div className="min-h-0 flex-1 overflow-hidden">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  Loading Monaco Editor...
                </div>
              }
            >
              <LazyMonacoCodeEditor
                value={activeFile.content}
                language={activeFile.language}
                path={activeFile.path}
                settings={settings}
                onChange={(nextVal) => updateFileContent(activeFile.path, nextVal)}
                onSaveRequested={() => void saveCurrentProject('Manual save')}
                onRunRequested={onRunRequested}
                onCursorChange={setCursorPos}
                registerCommands={registerEditorCommands}
              />
            </Suspense>
          </div>
        ) : (
          <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden" />
        )
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-[#718096]">
          <FileCode2 className="mb-3 h-10 w-10 opacity-40" />
          <p className="text-sm font-medium text-slate-700 dark:text-[#A8B6C8]">No file selected</p>
          <p className="mt-1 text-xs">Select a file from the explorer or create a new file to begin editing.</p>
        </div>
      )}

      {/* Editor Footer Bar */}
      {activeFile && (
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#A8B6C8]">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums">
              Ln {cursorPos.line}, Col {cursorPos.col}
            </span>
            <span aria-hidden="true">·</span>
            <span className="hidden sm:inline truncate max-w-[260px]" title={langMeta?.runtimeDescription}>
              {langMeta?.executable ? 'Executable runtime ready' : 'Highlight & edit mode'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="editor-engine-select" className="sr-only">
              Editor Engine
            </label>
            <select
              id="editor-engine-select"
              value={settings.editorEngine}
              onChange={(e) =>
                void updateSettings({ editorEngine: e.target.value as 'codemirror' | 'monaco' })
              }
              title="Switch between default CodeMirror 6 and optional Monaco editor"
              className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
            >
              <option value="codemirror">CodeMirror 6</option>
              <option value="monaco">Monaco</option>
            </select>
            <label htmlFor="editor-lang-select" className="sr-only">
              Language
            </label>
            <select
              id="editor-lang-select"
              value={activeFile.language}
              onChange={(e) => updateFileLanguage(activeFile.path, e.target.value as SupportedLanguage)}
              className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
            >
              {ALL_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
