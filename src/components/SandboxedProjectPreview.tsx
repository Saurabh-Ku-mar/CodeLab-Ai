import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Code2,
  ExternalLink,
  Loader2,
  Maximize,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { buildStandaloneProjectSrcDoc } from '../lib/projectPreview';

export type PreviewDeviceMode = 'responsive' | 'desktop' | 'tablet' | 'mobile';

interface SandboxedProjectPreviewProps {
  title: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  demoUrl?: string;
  newTabUrl?: string;
  onBackToDetails?: () => void;
  onViewSourceCode?: () => void;
  minHeightClass?: string;
  defaultDevice?: PreviewDeviceMode;
}

const DEVICE_META: Record<
  PreviewDeviceMode,
  { label: string; dimensionLabel: string; widthCss: string }
> = {
  mobile: { label: 'Mobile', dimensionLabel: '375px', widthCss: '375px' },
  tablet: { label: 'Tablet', dimensionLabel: '768px', widthCss: '768px' },
  desktop: { label: 'Desktop', dimensionLabel: '1440px', widthCss: '1440px' },
  responsive: { label: 'Full Width', dimensionLabel: '100% Responsive', widthCss: '100%' },
};

export const SandboxedProjectPreview: React.FC<SandboxedProjectPreviewProps> = ({
  title,
  htmlCode,
  cssCode,
  jsCode,
  demoUrl,
  newTabUrl,
  onBackToDetails,
  onViewSourceCode,
  minHeightClass = 'h-[460px] sm:h-[540px]',
  defaultDevice = 'responsive',
}) => {
  const [device, setDevice] = useState<PreviewDeviceMode>(defaultDevice);
  const [refreshCount, setRefreshCount] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const nonce = useMemo(() => `tpl_${refreshCount}_${Date.now()}`, [refreshCount]);

  const srcDoc = useMemo(
    () =>
      buildStandaloneProjectSrcDoc({
        title,
        htmlCode,
        cssCode,
        jsCode,
        nonce,
      }),
    [title, htmlCode, cssCode, jsCode, nonce]
  );

  useEffect(() => {
    setRuntimeError(null);
    setIframeLoading(true);
    const safetyTimer = window.setTimeout(() => setIframeLoading(false), 1200);
    return () => window.clearTimeout(safetyTimer);
  }, [srcDoc]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        channel?: string;
        nonce?: string;
        type?: string;
        message?: string;
      };
      if (!data || data.channel !== 'codelab-template-preview') return;
      if (data.nonce !== nonce) return;
      if (data.type === 'ready') {
        setIframeLoading(false);
      } else if (data.type === 'error' && data.message) {
        setRuntimeError(data.message);
        setIframeLoading(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [nonce]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen]);

  const activeDevice = DEVICE_META[device];

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426] ${
        fullscreen ? 'fixed inset-2 z-50 shadow-2xl sm:inset-3' : ''
      }`}
    >
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-[#A8B6C8]">
          {onBackToDetails && (
            <button
              type="button"
              onClick={onBackToDetails}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Project Details</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-500" />
            <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
              Sandboxed Live Preview
            </span>
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-[#1E2D45]">
            ·
          </span>
          <span
            className="font-mono text-[11px] tabular-nums text-cyan-700 dark:text-cyan-300 whitespace-nowrap"
            aria-label="Selected viewport dimensions"
          >
            {activeDevice.dimensionLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Device Viewport Switcher */}
          <div
            role="group"
            aria-label="Preview viewport width"
            className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#1E2D45] dark:bg-[#091426]"
          >
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              aria-label="Mobile view 375px"
              aria-pressed={device === 'mobile'}
              title="Mobile View (375px)"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                device === 'mobile'
                  ? 'bg-cyan-500/15 font-semibold text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Mobile</span>
            </button>

            <button
              type="button"
              onClick={() => setDevice('tablet')}
              aria-label="Tablet view 768px"
              aria-pressed={device === 'tablet'}
              title="Tablet View (768px)"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                device === 'tablet'
                  ? 'bg-cyan-500/15 font-semibold text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Tablet className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Tablet</span>
            </button>

            <button
              type="button"
              onClick={() => setDevice('desktop')}
              aria-label="Desktop view 1440px"
              aria-pressed={device === 'desktop'}
              title="Desktop View (1440px)"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                device === 'desktop'
                  ? 'bg-cyan-500/15 font-semibold text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Desktop</span>
            </button>

            <button
              type="button"
              onClick={() => setDevice('responsive')}
              aria-label="Full-width responsive mode"
              aria-pressed={device === 'responsive'}
              title="Full-width Responsive Mode (100%)"
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                device === 'responsive'
                  ? 'bg-cyan-500/15 font-semibold text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Maximize className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Full</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setRuntimeError(null);
              setIframeLoading(true);
              setRefreshCount((c) => c + 1);
            }}
            aria-label="Refresh live preview"
            title="Refresh Preview"
            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? 'Exit fullscreen preview' : 'Fullscreen preview'}
            title={fullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen Preview'}
            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{fullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>

          {onViewSourceCode && (
            <button
              type="button"
              onClick={onViewSourceCode}
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#F1F5F9] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
            >
              <Code2 className="h-3.5 w-3.5 text-cyan-500" />
              <span className="hidden md:inline">View Source</span>
            </button>
          )}

          {newTabUrl && (
            <a
              href={newTabUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open isolated preview in a new browser tab"
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap shrink-0"
            >
              <span>Open in New Tab</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {demoUrl && /^https?:\/\//i.test(demoUrl) && (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30] whitespace-nowrap shrink-0"
            >
              <span>External Demo</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {runtimeError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-mono break-all">Preview error: {runtimeError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRuntimeError(null)}
            className="rounded px-2 py-0.5 text-[11px] font-medium hover:bg-rose-500/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Isolated Sandbox Frame */}
      <div
        className={`relative flex w-full justify-center overflow-auto bg-slate-200/75 dark:bg-[#030712] ${
          fullscreen ? 'min-h-0 flex-1' : minHeightClass
        }`}
      >
        {iframeLoading && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/30 backdrop-blur-[1px]"
          >
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-md dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#F1F5F9]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-500" />
              <span>Initializing isolated preview...</span>
            </div>
          </div>
        )}

        <div
          className={`h-full shrink-0 bg-white transition-[width] duration-200 ease-out ${
            device !== 'responsive'
              ? 'my-3 overflow-hidden rounded-lg border border-slate-300 shadow-lg dark:border-[#1E2D45]'
              : 'w-full'
          }`}
          style={{ width: activeDevice.widthCss }}
        >
          <iframe
            key={nonce}
            title={`Sandboxed preview: ${title}`}
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-forms allow-modals"
            referrerPolicy="no-referrer"
            onLoad={() => setIframeLoading(false)}
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
};
