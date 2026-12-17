import React, { useEffect, useRef, useState } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { css as cssLang } from '@codemirror/lang-css';
import { html as htmlLang } from '@codemirror/lang-html';
import { javascript as jsLang } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { Archive, Check, Code2, Copy, Download, FileCode2 } from 'lucide-react';
import { downloadSingleSourceFile, exportTemplateProjectZip } from '../lib/projectPreview';
import { triggerBlobDownload } from '../lib/zip';
import { useIdeStore } from '../store/useIdeStore';

type SourceTab = 'html' | 'css' | 'js';

interface SourceCodeViewerProps {
  title: string;
  slug: string;
  description?: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  onCopyCode?: () => void;
  onOpenInIde?: () => void;
}

export const SourceCodeViewer: React.FC<SourceCodeViewerProps> = ({
  title,
  slug,
  description,
  htmlCode,
  cssCode,
  jsCode,
  onCopyCode,
  onOpenInIde,
}) => {
  const theme = useIdeStore((s) => s.settings.theme);
  const [activeTab, setActiveTab] = useState<SourceTab>('html');
  const [copiedTab, setCopiedTab] = useState<SourceTab | null>(null);
  const [exportingZip, setExportingZip] = useState(false);

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  const tabs: Array<{ id: SourceTab; label: string; filename: string; code: string; mime: string }> = [
    { id: 'html', label: 'HTML', filename: 'index.html', code: htmlCode, mime: 'text/html;charset=utf-8' },
    { id: 'css', label: 'CSS', filename: 'styles.css', code: cssCode, mime: 'text/css;charset=utf-8' },
    {
      id: 'js',
      label: 'JavaScript',
      filename: 'script.js',
      code: jsCode,
      mime: 'application/javascript;charset=utf-8',
    },
  ];

  const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];
  const isEmpty = currentTab.code.trim().length === 0;

  useEffect(() => {
    const host = editorHostRef.current;
    if (!host || isEmpty) {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
      return;
    }

    const langExt =
      activeTab === 'html' ? htmlLang() : activeTab === 'css' ? cssLang() : jsLang({ jsx: true });

    const extensions = [
      lineNumbers(),
      langExt,
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      EditorView.theme({
        '&': {
          fontSize: '13px',
          maxHeight: '540px',
          backgroundColor: theme === 'dark' ? '#050B16' : '#F8FAFC',
        },
        '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--font-mono)' },
        '.cm-gutters': {
          backgroundColor: theme === 'dark' ? '#091426' : '#F1F5F9',
          borderRight: theme === 'dark' ? '1px solid #1E2D45' : '1px solid #E2E8F0',
        },
      }),
    ];

    if (theme === 'dark') {
      extensions.push(oneDark);
    }

    const state = EditorState.create({
      doc: currentTab.code,
      extensions,
    });

    if (viewRef.current) {
      viewRef.current.destroy();
    }
    viewRef.current = new EditorView({ state, parent: host });

    return () => {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
  }, [activeTab, currentTab.code, isEmpty, theme]);

  const handleCopy = async () => {
    if (isEmpty) return;
    const { copyToClipboard } = await import('../lib/clipboard');
    const ok = await copyToClipboard(currentTab.code);
    if (ok) {
      setCopiedTab(currentTab.id);
      onCopyCode?.();
      setTimeout(() => setCopiedTab(null), 2000);
    }
  };

  const handleDownloadSingle = () => {
    if (isEmpty) return;
    downloadSingleSourceFile(currentTab.filename, currentTab.code, currentTab.mime);
  };

  const handleDownloadZip = async () => {
    setExportingZip(true);
    try {
      const blob = await exportTemplateProjectZip({
        title,
        slug,
        description,
        htmlCode,
        cssCode,
        jsCode,
      });
      triggerBlobDownload(blob, `${slug || 'codelab-project'}.zip`);
    } finally {
      setExportingZip(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]">
      {/* Tab Bar & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-3 py-2.5 dark:border-[#1E2D45]">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#050B16]" role="tablist">
          {tabs.map((tab) => {
            const tabEmpty = tab.code.trim().length === 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
                {tabEmpty ? ' (empty)' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={isEmpty}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
          >
            {copiedTab === currentTab.id ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-cyan-500" />
                <span>Copy {currentTab.label}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadSingle}
            disabled={isEmpty}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{currentTab.filename}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={exportingZip}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{exportingZip ? 'Zipping...' : 'Download ZIP'}</span>
          </button>

          {onOpenInIde && (
            <button
              type="button"
              onClick={onOpenInIde}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap shrink-0"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Open in IDE</span>
            </button>
          )}
        </div>
      </div>

      {/* Code Viewport */}
      {isEmpty ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center text-xs text-slate-500 dark:text-[#718096]">
          <FileCode2 className="h-6 w-6 opacity-60" />
          <p>No {currentTab.label} source code is included in this project.</p>
        </div>
      ) : (
        <div ref={editorHostRef} className="w-full overflow-x-auto" />
      )}
    </div>
  );
};
