import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { buildStandaloneProjectSrcDoc } from '../lib/projectPreview';

interface SandboxedProjectPreviewProps {
  title: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  demoUrl?: string;
  minHeightClass?: string;
}

type DeviceMode = 'desktop' | 'tablet' | 'mobile';

export const SandboxedProjectPreview: React.FC<SandboxedProjectPreviewProps> = ({
  title,
  htmlCode,
  cssCode,
  jsCode,
  demoUrl,
  minHeightClass = 'h-[440px] sm:h-[520px]',
}) => {
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [refreshCount, setRefreshCount] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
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
      if (data.type === 'error' && data.message) {
        setRuntimeError(data.message);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [nonce]);

  const frameWidth = device === 'mobile' ? '375px' : device === 'tablet' ? '768px' : '100%';

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426] ${
        fullscreen ? 'fixed inset-3 z-50 shadow-2xl' : ''
      }`}
    >
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#1E2D45] dark:bg-[#050B16]">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#A8B6C8]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-500" />
          <span className="font-medium text-slate-900 dark:text-[#F1F5F9] whitespace-nowrap">
            Sandboxed Live Preview
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#1E2D45] dark:bg-[#091426]">
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              aria-label="Mobile preview width"
              title="Mobile (375px)"
              className={`min-h-[32px] rounded-md px-2 py-1 text-xs transition-colors ${
                device === 'mobile'
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDevice('tablet')}
              aria-label="Tablet preview width"
              title="Tablet (768px)"
              className={`min-h-[32px] rounded-md px-2 py-1 text-xs transition-colors ${
                device === 'tablet'
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Tablet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              aria-label="Desktop preview width"
              title="Desktop (100%)"
              className={`min-h-[32px] rounded-md px-2 py-1 text-xs transition-colors ${
                device === 'desktop'
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B6C8]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setRuntimeError(null);
              setRefreshCount((c) => c + 1);
            }}
            aria-label="Refresh live preview"
            title="Refresh Preview"
            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline whitespace-nowrap">Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? 'Exit fullscreen preview' : 'Fullscreen preview'}
            title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen Preview'}
            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline whitespace-nowrap">
              {fullscreen ? 'Exit' : 'Fullscreen'}
            </span>
          </button>

          {demoUrl && /^https?:\/\//i.test(demoUrl) && (
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 text-xs font-medium text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap"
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
          className="flex items-start gap-2 border-b border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-mono break-all">Preview error: {runtimeError}</span>
        </div>
      )}

      {/* Isolated Sandbox Frame */}
      <div
        className={`flex w-full justify-center overflow-auto bg-slate-200/70 dark:bg-[#030712] ${
          fullscreen ? 'min-h-0 flex-1' : minHeightClass
        }`}
      >
        <div
          className={`h-full bg-white transition-all duration-200 ${
            device !== 'desktop'
              ? 'my-3 overflow-hidden rounded-lg border border-slate-300 shadow-lg dark:border-[#1E2D45]'
              : 'w-full'
          }`}
          style={{ width: frameWidth, maxWidth: '100%' }}
        >
          <iframe
            key={nonce}
            title={`Sandboxed preview: ${title}`}
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-forms allow-modals"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
};
