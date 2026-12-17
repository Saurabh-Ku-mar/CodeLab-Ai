import React, { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  AlertTriangle,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { bundleWebProject } from '../lib/bundler';
import { LANGUAGE_REGISTRY } from '../lib/languages';
import { useIdeStore } from '../store/useIdeStore';
import type { ViewportPreset } from '../types/ide';

export const VIEWPORT_PRESETS: ViewportPreset[] = [
  { id: 'full', label: 'Full', width: 'full', height: 'full' },
  { id: 'mobile', label: 'Mobile (375px)', width: 375, height: 667 },
  { id: 'mobile-lg', label: 'Mobile Lg (430px)', width: 430, height: 932 },
  { id: 'tablet', label: 'Tablet (768px)', width: 768, height: 1024 },
  { id: 'laptop', label: 'Laptop (1024px)', width: 1024, height: 768 },
  { id: 'desktop', label: 'Desktop (1440px)', width: 1440, height: 900 },
];

interface PreviewPaneProps {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  activeNonceRef: React.MutableRefObject<string>;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({ iframeRef, activeNonceRef }) => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const previewNonce = useIdeStore((s) => s.previewNonce);
  const previewError = useIdeStore((s) => s.previewError);
  const setPreviewError = useIdeStore((s) => s.setPreviewError);
  const bumpPreviewNonce = useIdeStore((s) => s.bumpPreviewNonce);
  const appendConsole = useIdeStore((s) => s.appendConsole);
  const clearConsole = useIdeStore((s) => s.clearConsole);
  const appendNetwork = useIdeStore((s) => s.appendNetwork);

  const [presetId, setPresetId] = useState<string>('full');
  const [customWidth, setCustomWidth] = useState<number>(390);
  const [customHeight, setCustomHeight] = useState<number>(844);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeFile = activeProject?.files.find((f) => f.path === activeProject.activeFilePath);
  const hasHtmlEntry = Boolean(
    activeProject?.files.some((f) => f.language === 'html')
  );
  const isMarkdownView = !hasHtmlEntry && activeFile?.language === 'markdown';

  const runNonce = useMemo(() => {
    const n = `nonce_${previewNonce}_${Date.now()}`;
    activeNonceRef.current = n;
    return n;
  }, [previewNonce, activeNonceRef]);

  const bundled = useMemo(() => {
    if (!activeProject || !hasHtmlEntry) return null;
    const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
    return bundleWebProject(activeProject, runNonce, originUrl);
  }, [activeProject, hasHtmlEntry, runNonce]);

  const sanitizedMarkdownHtml = useMemo(() => {
    if (!isMarkdownView || !activeFile) return '';
    const raw = marked.parse(activeFile.content, { async: false }) as string;
    return DOMPurify.sanitize(raw);
  }, [isMarkdownView, activeFile]);

  // Allow Escape key to exit fullscreen preview cleanly
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Listen for sandboxed iframe messages
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data as {
        channel?: string;
        nonce?: string;
        type?: string;
        payload?: {
          level?: 'log' | 'info' | 'warn' | 'error' | 'result';
          args?: string[];
          message?: string;
          id?: string;
          method?: string;
          url?: string;
          status?: number | 'error' | 'pending';
          durationMs?: number;
          type?: 'fetch' | 'xhr';
          error?: string;
        };
      };
      if (!data || data.channel !== 'codelab-preview') return;
      if (data.nonce !== activeNonceRef.current) return;

      if (data.type === 'console' && data.payload) {
        appendConsole({
          level: data.payload.level || 'log',
          args: data.payload.args || [],
          source: 'preview',
        });
      } else if (data.type === 'console-clear') {
        clearConsole();
      } else if (data.type === 'error' && data.payload?.message) {
        setPreviewError(data.payload.message);
        appendConsole({
          level: 'error',
          args: [data.payload.message],
          source: 'preview',
        });
      } else if (data.type === 'network' && data.payload) {
        appendNetwork({
          id: data.payload.id || `net_${Date.now()}`,
          method: data.payload.method || 'GET',
          url: data.payload.url || '',
          status: data.payload.status ?? 'pending',
          durationMs: data.payload.durationMs ?? 0,
          type: data.payload.type || 'fetch',
          timestamp: Date.now(),
          error: data.payload.error,
        });
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [activeNonceRef, appendConsole, appendNetwork, clearConsole, setPreviewError]);

  const selectedPreset = VIEWPORT_PRESETS.find((p) => p.id === presetId);
  const frameWidth =
    presetId === 'custom'
      ? `${customWidth}px`
      : selectedPreset && selectedPreset.width !== 'full'
        ? `${selectedPreset.width}px`
        : '100%';
  const frameHeight =
    presetId === 'custom'
      ? `${customHeight}px`
      : selectedPreset && selectedPreset.height !== 'full'
        ? `${selectedPreset.height}px`
        : '100%';

  const activeLangMeta = activeFile ? LANGUAGE_REGISTRY[activeFile.language] : null;

  return (
    <div
      className={`flex flex-col bg-slate-100 dark:bg-[#050B16] ${
        isFullscreen ? 'fixed inset-0 z-50' : 'h-full'
      }`}
    >
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-[#F1F5F9]">Preview</span>
          {hasHtmlEntry && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPresetId('mobile')}
                title="Mobile (375px)"
                className={`rounded p-1 ${presetId === 'mobile' ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' : 'text-slate-500 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'}`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPresetId('tablet')}
                title="Tablet (768px)"
                className={`rounded p-1 ${presetId === 'tablet' ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' : 'text-slate-500 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'}`}
              >
                <Tablet className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPresetId('full')}
                title="Full Width"
                className={`rounded p-1 ${presetId === 'full' ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' : 'text-slate-500 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'}`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>

              <select
                value={presetId}
                onChange={(e) => setPresetId(e.target.value)}
                aria-label="Viewport preset"
                className="ml-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
              >
                {VIEWPORT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Custom...</option>
              </select>

              {presetId === 'custom' && (
                <div className="flex items-center gap-1 text-xs">
                  <input
                    type="number"
                    min={240}
                    max={2560}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Math.max(240, Number(e.target.value) || 375))}
                    aria-label="Custom viewport width"
                    className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
                  />
                  <span>×</span>
                  <input
                    type="number"
                    min={240}
                    max={2160}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Math.max(240, Number(e.target.value) || 667))}
                    aria-label="Custom viewport height"
                    className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setPreviewError(null);
              bumpPreviewNonce();
            }}
            title="Refresh Preview"
            className="rounded p-1.5 text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen Preview'}
            className="rounded p-1.5 text-slate-600 hover:bg-slate-200 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Preview Error Banner */}
      {(previewError || (bundled && bundled.errors.length > 0)) && (
        <div className="flex items-start gap-2 border-b border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1 font-mono">
            {previewError || bundled?.errors.map((e) => `${e.filePath}: ${e.message}`).join(' | ')}
          </div>
          <button
            type="button"
            onClick={() => setPreviewError(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Viewport Area */}
      <div className="min-h-0 flex-1 overflow-auto p-0">
        {hasHtmlEntry && bundled ? (
          <div className="flex h-full w-full items-start justify-center overflow-auto bg-slate-200/70 p-0 dark:bg-[#030712]">
            <div
              className={`bg-white transition-all ${
                presetId !== 'full'
                  ? 'my-4 overflow-hidden rounded-lg border border-slate-300 shadow-lg dark:border-[#1E2D45]'
                  : 'h-full w-full'
              }`}
              style={{
                width: frameWidth,
                height: frameHeight,
                maxWidth: '100%',
              }}
            >
              <iframe
                ref={iframeRef}
                key={runNonce}
                title="CodeLab AI Sandboxed Preview"
                srcDoc={bundled.srcDoc}
                sandbox="allow-scripts allow-forms allow-modals"
                referrerPolicy="no-referrer"
                className="h-full w-full border-0 bg-white"
              />
            </div>
          </div>
        ) : isMarkdownView ? (
          <div
            className="prose prose-sm max-w-none p-6 text-slate-800 dark:prose-invert dark:text-[#F1F5F9]"
            dangerouslySetInnerHTML={{ __html: sanitizedMarkdownHtml }}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 dark:border-[#1E2D45] dark:bg-[#091426]">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {activeLangMeta?.label || 'Workspace'} Execution Mode
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                {activeLangMeta?.runtimeDescription ||
                  'Add an index.html file to render a web preview, or click Run to execute supported scripts in the Output or Console panel.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
