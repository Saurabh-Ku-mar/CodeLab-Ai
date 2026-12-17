import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FolderSync,
  Loader2,
  Play,
  Plus,
  Power,
  RotateCcw,
  Send,
  Square,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  createSandboxSession,
  execSandboxCommand,
  getSandboxStatus,
  killSandboxSession,
  openSandboxSseStream,
  parseAnsiSegments,
  pullSandboxFiles,
  restartSandboxSession,
  sendSandboxInput,
  syncSandboxFiles,
  type SandboxStatusResponse,
} from '../lib/sandboxClient';
import { useIdeStore } from '../store/useIdeStore';

interface TerminalTab {
  id: string;
  label: string;
  sessionId: string | null;
  sessionToken: string | null;
  sandboxIdMasked: string | null;
  status: 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';
  output: string;
  error: string | null;
  commandHistory: string[];
}

function createEmptyTab(index: number): TerminalTab {
  return {
    id: `term_${Date.now()}_${index}`,
    label: `Linux ${index}`,
    sessionId: null,
    sessionToken: null,
    sandboxIdMasked: null,
    status: 'idle',
    output: '',
    error: null,
    commandHistory: [],
  };
}

export const LinuxTerminalPanel: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const importFilesToActiveProject = useIdeStore((s) => s.importFilesToActiveProject);
  const setPythonExecutionMode = useIdeStore((s) => s.setPythonExecutionMode);
  const setBottomTab = useIdeStore((s) => s.setBottomTab);
  const recordExecution = useIdeStore((s) => s.recordExecution);

  const [statusInfo, setStatusInfo] = useState<SandboxStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [tabs, setTabs] = useState<TerminalTab[]>(() => [createEmptyTab(1)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => '');
  const [cmdInput, setCmdInput] = useState('');
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [syncing, setSyncing] = useState(false);

  const streamsRef = useRef<Map<string, AbortController>>(new Map());
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  const currentTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  useEffect(() => {
    if (!activeTabId && tabs[0]) {
      setActiveTabId(tabs[0].id);
    }
  }, [activeTabId, tabs]);

  useEffect(() => {
    let mounted = true;
    getSandboxStatus()
      .then((info) => {
        if (mounted) setStatusInfo(info);
      })
      .catch(() => {
        if (mounted) {
          setStatusInfo({
            configured: false,
            provider: 'e2b',
            workspaceRoot: '/home/user/workspace',
            maxSessionMinutes: 55,
            idleTimeoutMinutes: 30,
            setupInstructions: 'Set E2B_API_KEY in server environment variables to enable Linux sandboxes.',
          });
        }
      })
      .finally(() => {
        if (mounted) setLoadingStatus(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const activeStreams = streamsRef.current;
    return () => {
      for (const ctrl of activeStreams.values()) {
        ctrl.abort();
      }
      activeStreams.clear();
    };
  }, []);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [currentTab?.output]);

  const updateTab = useCallback((tabId: string, updater: (prev: TerminalTab) => TerminalTab) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? updater(t) : t)));
  }, []);

  const connectStream = useCallback(
    (tabId: string, sessionId: string, sessionToken: string) => {
      const existingCtrl = streamsRef.current.get(tabId);
      if (existingCtrl) existingCtrl.abort();

      const ctrl = new AbortController();
      streamsRef.current.set(tabId, ctrl);

      void openSandboxSseStream({
        sessionId,
        sessionToken,
        cols: 100,
        rows: 26,
        signal: ctrl.signal,
        onReady: (info) => {
          updateTab(tabId, (t) => ({
            ...t,
            status: 'connected',
            sandboxIdMasked: info.sandboxIdMasked || t.sandboxIdMasked,
            error: null,
          }));
        },
        onOutput: (chunk) => {
          updateTab(tabId, (t) => ({
            ...t,
            output: (t.output + chunk).slice(-80_000),
          }));
        },
        onExit: (reason) => {
          updateTab(tabId, (t) => ({
            ...t,
            status: 'disconnected',
            output: `${t.output}\n[${reason}]\n`,
          }));
        },
        onError: (msg) => {
          updateTab(tabId, (t) => ({
            ...t,
            status: 'error',
            error: msg,
          }));
        },
      }).catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        const msg = err instanceof Error ? err.message : 'Terminal stream disconnected.';
        updateTab(tabId, (t) => ({
          ...t,
          status: 'error',
          error: msg,
        }));
      });
    },
    [updateTab]
  );

  const startSession = useCallback(
    async (tabId: string) => {
      const projectFiles = (activeProject?.files || []).map((f) => ({
        path: f.path,
        content: f.content,
      }));
      const targetTab = tabs.find((t) => t.id === tabId);

      updateTab(tabId, (t) => ({
        ...t,
        status: 'connecting',
        error: null,
        output: t.output
          ? `${t.output}\nStarting isolated Linux sandbox...\n`
          : 'Provisioning isolated E2B Linux microVM and syncing workspace files...\n',
      }));

      try {
        const created = await createSandboxSession({
          label: targetTab?.label || 'Linux Terminal',
          cols: 100,
          rows: 26,
          files: projectFiles,
        });
        updateTab(tabId, (t) => ({
          ...t,
          sessionId: created.sessionId,
          sessionToken: created.sessionToken,
          sandboxIdMasked: created.sandboxIdMasked,
          status: 'connected',
          output: `${t.output}Connected (${created.sandboxIdMasked}) · Synced ${created.syncedFiles} files to /home/user/workspace\n`,
        }));
        connectStream(tabId, created.sessionId, created.sessionToken);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not start Linux sandbox.';
        updateTab(tabId, (t) => ({
          ...t,
          status: 'error',
          error: msg,
        }));
      }
    },
    [activeProject?.files, connectStream, tabs, updateTab]
  );

  const handleSendLine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTab) return;
    const raw = cmdInput;
    if (!currentTab.sessionId || !currentTab.sessionToken || currentTab.status !== 'connected') {
      return;
    }

    setCmdInput('');
    setHistoryCursor(-1);

    if (raw.trim()) {
      updateTab(currentTab.id, (t) => ({
        ...t,
        commandHistory: [raw.trim(), ...t.commandHistory.slice(0, 49)],
      }));
    }

    try {
      await sendSandboxInput(currentTab.sessionId, currentTab.sessionToken, `${raw}\n`);
    } catch (err: unknown) {
      updateTab(currentTab.id, (t) => ({
        ...t,
        error: err instanceof Error ? err.message : 'Failed to send input.',
      }));
    }
  };

  const handleInterrupt = async () => {
    if (!currentTab?.sessionId || !currentTab.sessionToken) return;
    await sendSandboxInput(currentTab.sessionId, currentTab.sessionToken, '\u0003').catch(
      () => {}
    );
  };

  const handleSyncToSandbox = async () => {
    if (!currentTab?.sessionId || !currentTab.sessionToken || !activeProject) return;
    setSyncing(true);
    try {
      const count = await syncSandboxFiles(
        currentTab.sessionId,
        currentTab.sessionToken,
        activeProject.files.map((f) => ({ path: f.path, content: f.content }))
      );
      updateTab(currentTab.id, (t) => ({
        ...t,
        output: `${t.output}\n[Synced ${count} workspace files to /home/user/workspace]\n`,
      }));
    } catch (err: unknown) {
      updateTab(currentTab.id, (t) => ({
        ...t,
        error: err instanceof Error ? err.message : 'Sync failed.',
      }));
    } finally {
      setSyncing(false);
    }
  };

  const handlePullActiveFile = async () => {
    if (!currentTab?.sessionId || !currentTab.sessionToken || !activeProject?.activeFilePath) return;
    setSyncing(true);
    try {
      const files = await pullSandboxFiles(currentTab.sessionId, currentTab.sessionToken, [
        activeProject.activeFilePath,
      ]);
      if (files.length > 0) {
        await importFilesToActiveProject(files);
        updateTab(currentTab.id, (t) => ({
          ...t,
          output: `${t.output}\n[Pulled ${files[0].path} from sandbox into editor]\n`,
        }));
      } else {
        updateTab(currentTab.id, (t) => ({
          ...t,
          output: `${t.output}\n[File ${activeProject.activeFilePath} not found in /home/user/workspace]\n`,
        }));
      }
    } catch (err: unknown) {
      updateTab(currentTab.id, (t) => ({
        ...t,
        error: err instanceof Error ? err.message : 'Pull failed.',
      }));
    } finally {
      setSyncing(false);
    }
  };

  const handleRunActivePython = async () => {
    if (!currentTab?.sessionId || !currentTab.sessionToken || !activeProject) return;
    const active = activeProject.files.find((f) => f.path === activeProject.activeFilePath);
    const target =
      active?.language === 'python'
        ? active
        : activeProject.files.find((f) => f.language === 'python');
    if (!target) return;

    setSyncing(true);
    try {
      await syncSandboxFiles(
        currentTab.sessionId,
        currentTab.sessionToken,
        activeProject.files.map((f) => ({ path: f.path, content: f.content }))
      );
      const res = await execSandboxCommand(
        currentTab.sessionId,
        currentTab.sessionToken,
        `python3 ${JSON.stringify(target.path)}`
      );
      recordExecution({
        projectId: activeProject.id,
        filePath: target.path,
        runtime: 'python-linux',
        status: res.exitCode === 0 ? 'success' : 'error',
        durationMs: res.durationMs,
        outputPreview: (res.stdout || res.stderr || `Exit code ${res.exitCode}`).slice(0, 160),
      });
    } catch (err: unknown) {
      updateTab(currentTab.id, (t) => ({
        ...t,
        error: err instanceof Error ? err.message : 'Failed to execute Python script in Linux sandbox.',
      }));
    } finally {
      setSyncing(false);
    }
  };

  const handleRestartSession = async () => {
    if (!currentTab?.sessionId || !currentTab.sessionToken) {
      if (currentTab) await startSession(currentTab.id);
      return;
    }
    const existingCtrl = streamsRef.current.get(currentTab.id);
    if (existingCtrl) existingCtrl.abort();

    updateTab(currentTab.id, (t) => ({
      ...t,
      status: 'connecting',
      error: null,
      output: 'Restarting Linux sandbox environment...\n',
    }));

    try {
      const fresh = await restartSandboxSession(
        currentTab.sessionId,
        currentTab.sessionToken,
        (activeProject?.files || []).map((f) => ({ path: f.path, content: f.content }))
      );
      updateTab(currentTab.id, (t) => ({
        ...t,
        sessionId: fresh.sessionId,
        sessionToken: fresh.sessionToken,
        sandboxIdMasked: fresh.sandboxIdMasked,
        status: 'connected',
        output: `Restarted sandbox (${fresh.sandboxIdMasked}) · Synced ${fresh.syncedFiles} files\n`,
      }));
      connectStream(currentTab.id, fresh.sessionId, fresh.sessionToken);
    } catch (err: unknown) {
      updateTab(currentTab.id, (t) => ({
        ...t,
        status: 'error',
        error: err instanceof Error ? err.message : 'Restart failed.',
      }));
    }
  };

  const handleKillTabSession = async (tab: TerminalTab, removeTab = false) => {
    const ctrl = streamsRef.current.get(tab.id);
    if (ctrl) {
      ctrl.abort();
      streamsRef.current.delete(tab.id);
    }
    if (tab.sessionId && tab.sessionToken) {
      await killSandboxSession(tab.sessionId, tab.sessionToken);
    }
    if (removeTab && tabs.length > 1) {
      setTabs((prev) => {
        const next = prev.filter((t) => t.id !== tab.id);
        if (activeTabId === tab.id && next[0]) {
          setActiveTabId(next[0].id);
        }
        return next;
      });
    } else {
      updateTab(tab.id, (t) => ({
        ...t,
        sessionId: null,
        sessionToken: null,
        sandboxIdMasked: null,
        status: 'disconnected',
        output: `${t.output}\n[Sandbox terminated]\n`,
      }));
    }
  };

  const handleAddSessionTab = () => {
    if (tabs.length >= 4) return;
    const nextTab = createEmptyTab(tabs.length + 1);
    setTabs((prev) => [...prev, nextTab]);
    setActiveTabId(nextTab.id);
  };

  const handleKeyDownInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!currentTab) return;
    if (e.key === 'ArrowUp') {
      if (currentTab.commandHistory.length === 0) return;
      e.preventDefault();
      const nextIdx = Math.min(historyCursor + 1, currentTab.commandHistory.length - 1);
      setHistoryCursor(nextIdx);
      setCmdInput(currentTab.commandHistory[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setCmdInput('');
      } else {
        const nextIdx = historyCursor - 1;
        setHistoryCursor(nextIdx);
        setCmdInput(currentTab.commandHistory[nextIdx] || '');
      }
    }
  };

  const ansiSegments = useMemo(
    () => parseAnsiSegments(currentTab?.output || ''),
    [currentTab?.output]
  );

  if (loadingStatus) {
    return (
      <div className="flex h-full items-center justify-center gap-2 bg-[#050B16] p-4 text-xs text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
        <span>Checking Linux sandbox runtime configuration...</span>
      </div>
    );
  }

  if (statusInfo && !statusInfo.configured) {
    return (
      <div className="flex h-full flex-col justify-between overflow-y-auto bg-slate-50 p-4 text-xs dark:bg-[#050B16]">
        <div className="max-w-3xl space-y-3 rounded-xl border border-amber-500/30 bg-white p-4 dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Linux Sandbox Requires Server API Key Configuration</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPythonExecutionMode('browser');
                setBottomTab('output');
              }}
              className="whitespace-nowrap rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              Switch to Browser Python (Pyodide)
            </button>
          </div>

          <p className="leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            Mode B provisions real isolated Linux containers (Bash, Python 3, pip, file system) via E2B Firecracker microVMs so untrusted commands never touch the host server. No <code className="font-mono text-cyan-600 dark:text-cyan-300">E2B_API_KEY</code> is currently set on the server.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-[#1E2D45]">
              <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">Setup Steps</div>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] text-slate-600 dark:text-[#A8B6C8]">
                <li>Create a free account at e2b.dev and generate an API key.</li>
                <li>Add <code className="font-mono">E2B_API_KEY</code> to <code className="font-mono">.env</code> or Vercel Environment Variables.</li>
                <li>Restart the server or redeploy, then click Connect here.</li>
              </ol>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-[#1E2D45]">
              <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">E2B Provider Tiers</div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
                Hobby tier is free ($0/mo + $100 one-time usage credit, up to 1h session limit). Pro tier ($150/mo) supports up to 24h sandboxes and higher concurrency.
              </p>
              <a
                href="https://e2b.dev/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-600 hover:underline dark:text-cyan-400"
              >
                <span>Open E2B Documentation</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#050B16] text-slate-100">
      {/* Linux Multi-Session Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2D45] bg-[#091426] px-2.5 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = tab.id === currentTab?.id;
            return (
              <div
                key={tab.id}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                  active
                    ? 'border-cyan-500/50 bg-[#101D30] text-cyan-300'
                    : 'border-transparent text-[#A8B6C8] hover:bg-[#101D30]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className="flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Terminal className="h-3 w-3" />
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] opacity-75">· {tab.status}</span>
                </button>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleKillTabSession(tab, true)}
                    aria-label={`Close ${tab.label}`}
                    className="rounded p-0.5 text-slate-400 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
          {tabs.length < 4 && (
            <button
              type="button"
              onClick={handleAddSessionTab}
              title="Open another independent Linux terminal session"
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#A8B6C8] hover:bg-[#101D30] hover:text-white"
            >
              <Plus className="h-3 w-3" />
              <span>Session</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {currentTab?.status !== 'connected' && currentTab?.status !== 'connecting' ? (
            <button
              type="button"
              onClick={() => currentTab && void startSession(currentTab.id)}
              className="flex items-center gap-1 whitespace-nowrap rounded bg-cyan-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500"
            >
              <Power className="h-3 w-3" />
              <span>Start Sandbox</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={syncing || currentTab.status !== 'connected'}
                onClick={() => void handleRunActivePython()}
                title="Sync project and execute active Python file in Linux sandbox"
                className="flex items-center gap-1 whitespace-nowrap rounded bg-cyan-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Play className="h-3 w-3" />
                <span>Run .py</span>
              </button>
              <button
                type="button"
                disabled={syncing || currentTab.status !== 'connected'}
                onClick={() => void handleSyncToSandbox()}
                title="Push editor files into /home/user/workspace"
                className="flex items-center gap-1 whitespace-nowrap rounded border border-[#1E2D45] px-2 py-1 text-[11px] text-[#A8B6C8] hover:bg-[#101D30] hover:text-white disabled:opacity-50"
              >
                <FolderSync className="h-3 w-3" />
                <span className="hidden sm:inline">Sync</span>
              </button>
              <button
                type="button"
                disabled={syncing || currentTab.status !== 'connected'}
                onClick={() => void handlePullActiveFile()}
                title="Pull active file back from /home/user/workspace into editor"
                className="flex items-center gap-1 whitespace-nowrap rounded border border-[#1E2D45] px-2 py-1 text-[11px] text-[#A8B6C8] hover:bg-[#101D30] hover:text-white disabled:opacity-50"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">Pull</span>
              </button>
              <button
                type="button"
                onClick={() => void handleInterrupt()}
                title="Send Ctrl+C interrupt signal"
                className="flex items-center gap-1 whitespace-nowrap rounded border border-[#1E2D45] px-2 py-1 text-[11px] text-amber-300 hover:bg-[#101D30]"
              >
                <Square className="h-3 w-3" />
                <span>Ctrl+C</span>
              </button>
              <button
                type="button"
                onClick={() => void handleRestartSession()}
                title="Restart Linux sandbox container"
                className="flex items-center gap-1 whitespace-nowrap rounded border border-[#1E2D45] px-2 py-1 text-[11px] text-[#A8B6C8] hover:bg-[#101D30]"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Restart</span>
              </button>
              <button
                type="button"
                onClick={() => currentTab && void handleKillTabSession(currentTab, false)}
                title="Kill sandbox session"
                className="flex items-center gap-1 whitespace-nowrap rounded border border-rose-500/30 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/10"
              >
                <Power className="h-3 w-3" />
                <span className="hidden sm:inline">Kill</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() =>
              currentTab && updateTab(currentTab.id, (t) => ({ ...t, output: '', error: null }))
            }
            title="Clear terminal screen"
            className="rounded p-1 text-[#A8B6C8] hover:bg-[#101D30]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {currentTab?.error && (
        <div className="border-b border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300">
          {currentTab.error}
        </div>
      )}

      {/* Terminal Output Viewport */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
        {currentTab?.status === 'idle' && !currentTab.output ? (
          <div className="flex h-full flex-col items-start justify-center gap-2 text-slate-400">
            <p>
              Isolated Ubuntu Linux environment ready via E2B microVMs ({statusInfo?.workspaceRoot}).
            </p>
            <button
              type="button"
              onClick={() => currentTab && void startSession(currentTab.id)}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <Power className="h-3.5 w-3.5" />
              <span>Connect Linux Terminal</span>
            </button>
          </div>
        ) : (
          <pre className="whitespace-pre-wrap break-words font-mono">
            {ansiSegments.map((seg, i) => (
              <span key={i} className={seg.className}>
                {seg.text}
              </span>
            ))}
            <div ref={terminalEndRef} />
          </pre>
        )}
      </div>

      {/* Interactive Shell Input */}
      <form
        onSubmit={handleSendLine}
        className="flex items-center gap-2 border-t border-[#1E2D45] bg-[#091426] px-3 py-1.5"
      >
        <span className="font-mono text-xs font-semibold text-cyan-400">$</span>
        <input
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          onKeyDown={handleKeyDownInput}
          disabled={currentTab?.status !== 'connected'}
          placeholder={
            currentTab?.status === 'connected'
              ? 'Type bash or python3 command (Up/Down for history)...'
              : 'Start sandbox session to enter shell commands...'
          }
          aria-label="Linux sandbox shell command input"
          className="min-w-0 flex-1 bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={currentTab?.status !== 'connected'}
          className="flex items-center gap-1 rounded bg-cyan-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
        >
          <Send className="h-3 w-3" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};
