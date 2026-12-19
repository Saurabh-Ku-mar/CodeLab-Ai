import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  FolderOpen,
  Radio,
  RefreshCw,
  Shield,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import { getSupabaseClient, getSupabaseConfig } from '../lib/supabase/client';
import { useAuthStore } from '../store/useAuthStore';
import { useIdeStore } from '../store/useIdeStore';

import { runPyodideOnce } from '../lib/academy/runtimeRunner';

type DbTab = 'sqlite' | 'tables' | 'sql' | 'storage' | 'realtime';

const CORE_MIGRATION_SQL = `-- CodeLab AI Core Supabase Migration (Run in Supabase SQL Editor)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_id text,
  name text not null,
  description text not null default '',
  template_id text not null default 'blank-html',
  runtime_mode text not null default 'web',
  entry_html_path text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects enable row level security;
create policy "projects_owner_all" on public.projects
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);`;

interface DatabaseStudioViewProps {
  onOpenAuthModal: () => void;
}

export const DatabaseStudioView: React.FC<DatabaseStudioViewProps> = ({ onOpenAuthModal }) => {
  const config = useAuthStore((s) => s.config);
  const user = useAuthStore((s) => s.user);
  const activeProject = useIdeStore((s) => s.activeProject);

  const [tab, setTab] = useState<DbTab>('tables');
  const [tables, setTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState('projects');
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [dbError, setDbError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [storageFiles, setStorageFiles] = useState<Array<{ name: string; updated_at?: string }>>([]);
  const [realtimeChannel, setRealtimeChannel] = useState('codelab-room');
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [realtimeMessages, setRealtimeMessages] = useState<Array<{ ts: string; payload: string }>>([]);
  const [realtimeInput, setRealtimeInput] = useState('{"event":"ping"}');

  const [sqlDraft, setSqlDraft] = useState(CORE_MIGRATION_SQL);
  const [copiedSql, setCopiedSql] = useState(false);
  const [sqliteScript, setSqliteScript] = useState(
    `CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, score INT);\nINSERT INTO students (name, score) VALUES ('Asha', 92), ('Ravi', 78), ('Neha', 88);\nSELECT name, score FROM students WHERE score >= 80 ORDER BY score DESC;`
  );
  const [sqliteOut, setSqliteOut] = useState('');
  const [sqliteErr, setSqliteErr] = useState('');
  const [sqliteRunning, setSqliteRunning] = useState(false);

  const runSqliteLab = async () => {
    setSqliteRunning(true);
    setSqliteOut('');
    setSqliteErr('');
    try {
      const py = `import sqlite3\nconn = sqlite3.connect(":memory:")\ncur = conn.cursor()\nstmts = [s.strip() for s in ${JSON.stringify(sqliteScript)}.split(";") if s.strip()]\nfor st in stmts:\n    cur.execute(st)\n    if st.lower().startswith(("select", "pragma", "with")):\n        cols = [d[0] for d in (cur.description or [])]\n        rows = cur.fetchall()\n        print(" | ".join(cols))\n        for r in rows:\n            print(" | ".join(str(x) for x in r))\nconn.commit()\n`;
      const res = await runPyodideOnce(py, 'sqlite_lab.py');
      setSqliteOut(res.stdout || 'SQL executed cleanly (no rows returned).');
      setSqliteErr(res.stderr);
    } finally {
      setSqliteRunning(false);
    }
  };

  const loadSchemaTables = async () => {
    const cfg = getSupabaseConfig();
    if (cfg.source === 'none') return;
    setLoading(true);
    setDbError(null);
    try {
      const res = await fetch(`${cfg.url}/rest/v1/`, {
        headers: {
          apikey: cfg.publishableKey,
          Accept: 'application/openapi+json',
        },
      });
      if (!res.ok) throw new Error(`PostgREST metadata returned HTTP ${res.status}`);
      const spec = (await res.json()) as { paths?: Record<string, unknown> };
      const tableNames = Object.keys(spec.paths || {})
        .map((p) => p.replace(/^\//, ''))
        .filter((p) => p && !p.startsWith('rpc/'));
      setTables(tableNames);
      if (tableNames.length > 0 && !tableNames.includes(selectedTable)) {
        setSelectedTable(tableNames[0]);
      }
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : 'Unable to inspect schema.');
    } finally {
      setLoading(false);
    }
  };

  const queryTableRows = async (tableName: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    setLoading(true);
    setDbError(null);
    try {
      const { data, error } = await client.from(tableName).select('*').limit(25);
      if (error) throw error;
      setRows((data ?? []) as Array<Record<string, unknown>>);
    } catch (err: unknown) {
      setRows([]);
      setDbError(err instanceof Error ? err.message : 'Query failed.');
    } finally {
      setLoading(false);
    }
  };

  const loadStorageFiles = async () => {
    const client = getSupabaseClient();
    if (!client || !user) return;
    setLoading(true);
    setDbError(null);
    try {
      const { data, error } = await client.storage.from('project-assets').list(user.id, { limit: 50 });
      if (error) throw error;
      setStorageFiles((data ?? []).map((item) => ({ name: item.name, updated_at: item.updated_at ?? undefined })));
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : 'Unable to list storage files.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (config.source !== 'none') {
      void loadSchemaTables();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.url]);

  useEffect(() => {
    if (!realtimeConnected) return;
    const client = getSupabaseClient();
    if (!client) return;
    const channel = client.channel(realtimeChannel);
    channel
      .on('broadcast', { event: 'message' }, (msg) => {
        setRealtimeMessages((prev) => [
          { ts: new Date().toLocaleTimeString(), payload: JSON.stringify(msg.payload) },
          ...prev.slice(0, 29),
        ]);
      })
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [realtimeConnected, realtimeChannel]);

  const sqlValidationWarnings = (() => {
    const issues: string[] = [];
    if (/create\s+table/i.test(sqlDraft) && !/enable\s+row\s+level\s+security/i.test(sqlDraft)) {
      issues.push('Table creation detected without ENABLE ROW LEVEL SECURITY.');
    }
    if (/drop\s+table|truncate\s+/i.test(sqlDraft)) {
      issues.push('Destructive DDL detected (DROP / TRUNCATE). Review carefully before running.');
    }
    return issues;
  })();

  const projectSqlFiles = activeProject?.files.filter((f) => f.language === 'sql') ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
            <Database className="h-4 w-4" />
            <span className="text-xs font-semibold">Backend &amp; Database Studio</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
            PostgreSQL, Auth, Storage &amp; Realtime
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            Inspect real Supabase tables via PostgREST, verify RLS policies, browse Storage buckets, and test Realtime channels.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAuthModal}
          className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
        >
          {user ? `Account: ${user.email}` : config.source === 'none' ? 'Connect Supabase' : 'Sign In / Configure'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
        {(
          [
            { id: 'sqlite', label: 'SQLite Lab (Pyodide)', icon: Database },
            { id: 'tables', label: 'Supabase Tables', icon: Table2 },
            { id: 'sql', label: 'SQL & Migrations', icon: Shield },
            { id: 'storage', label: 'Storage Bucket', icon: FolderOpen },
            { id: 'realtime', label: 'Realtime Channel', icon: Radio },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium ${
                tab === item.id
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {dbError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
          {dbError}
        </div>
      )}

      {tab === 'tables' && (
        <div className="grid gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold">Exposed Tables</h2>
              <button
                type="button"
                onClick={() => void loadSchemaTables()}
                disabled={config.source === 'none' || loading}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-[#101D30]"
                title="Refresh schema"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
            {config.source === 'none' ? (
              <p className="text-xs text-slate-500 dark:text-[#718096]">
                Connect a Supabase project to inspect live PostgREST tables.
              </p>
            ) : tables.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#718096]">
                No tables exposed or schema metadata restricted.
              </p>
            ) : (
              <div className="space-y-1">
                {tables.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setSelectedTable(t);
                      void queryTableRows(t);
                    }}
                    className={`w-full rounded-lg px-3 py-2 text-left font-mono text-xs ${
                      selectedTable === t
                        ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                        : 'hover:bg-slate-100 dark:hover:bg-[#101D30]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-3 dark:border-[#1E2D45] dark:bg-[#091426]">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-xs font-semibold">
                Query Preview: <span className="font-mono text-cyan-500">{selectedTable}</span>
              </div>
              <button
                type="button"
                disabled={config.source === 'none' || loading}
                onClick={() => void queryTableRows(selectedTable)}
                className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
              >
                Fetch 25 Rows
              </button>
            </div>
            {rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-[#1E2D45] dark:text-[#718096]">
                {config.source === 'none'
                  ? 'Connect Supabase and sign in to query RLS-protected rows.'
                  : 'Select a table and click Fetch 25 Rows to inspect real records.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E2D45]">
                      {Object.keys(rows[0]).map((col) => (
                        <th key={col} className="px-2 py-2 font-semibold text-slate-500">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-b border-slate-100 dark:border-[#101D30]">
                        {Object.keys(rows[0]).map((col) => (
                          <td key={col} className="max-w-[200px] truncate px-2 py-2">
                            {typeof r[col] === 'object' ? JSON.stringify(r[col]) : String(r[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'sql' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">SQL Migration &amp; RLS Validator</h2>
              <p className="text-slate-500 dark:text-[#718096]">
                Full production migration lives in <code className="font-mono">supabase/migrations/202612080001_codelab_schema.sql</code>. Copy and execute in your Supabase SQL Editor.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {projectSqlFiles.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSqlDraft(f.content)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono hover:bg-slate-100 dark:border-[#1E2D45] dark:hover:bg-[#101D30]"
                >
                  Load {f.path}
                </button>
              ))}
              <button
                type="button"
                onClick={async () => {
                  const { copyToClipboard } = await import('../lib/clipboard');
                  const ok = await copyToClipboard(sqlDraft);
                  if (ok) {
                    setCopiedSql(true);
                    setTimeout(() => setCopiedSql(false), 1500);
                  }
                }}
                className="flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 font-semibold text-white hover:bg-cyan-500"
              >
                {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedSql ? 'Copied' : 'Copy SQL'}</span>
              </button>
            </div>
          </div>

          {sqlValidationWarnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200">
              {sqlValidationWarnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          <textarea
            rows={14}
            value={sqlDraft}
            onChange={(e) => setSqlDraft(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16]"
          />
        </div>
      )}

      {tab === 'storage' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Storage Browser (project-assets)</h2>
              <p className="text-slate-500 dark:text-[#718096]">
                Files are scoped to <code className="font-mono">{user ? `${user.id}/` : '<user_id>/'}</code> under owner-only RLS policies.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!user}
                onClick={() => void loadStorageFiles()}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40 dark:border-[#1E2D45]"
              >
                Refresh Files
              </button>
              <label className={`flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 font-semibold text-white ${!user ? 'pointer-events-none opacity-40' : ''}`}>
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Asset</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    const client = getSupabaseClient();
                    if (!file || !client || !user) return;
                    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                    const { error } = await client.storage
                      .from('project-assets')
                      .upload(`${user.id}/${safeName}`, file, { upsert: true });
                    if (error) setDbError(error.message);
                    else void loadStorageFiles();
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {!user ? (
            <p className="text-slate-500 dark:text-[#718096]">
              Sign in with your connected Supabase account to upload and manage storage objects.
            </p>
          ) : storageFiles.length === 0 ? (
            <p className="text-slate-500 dark:text-[#718096]">No files found in your folder yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#1E2D45] dark:border-[#1E2D45]">
              {storageFiles.map((sf) => (
                <div key={sf.name} className="flex items-center justify-between px-3 py-2">
                  <span className="font-mono">{sf.name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const client = getSupabaseClient();
                      if (!client || !user) return;
                      await client.storage.from('project-assets').remove([`${user.id}/${sf.name}`]);
                      void loadStorageFiles();
                    }}
                    className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'realtime' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={realtimeChannel}
              onChange={(e) => setRealtimeChannel(e.target.value)}
              disabled={realtimeConnected}
              placeholder="Channel name"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            <button
              type="button"
              disabled={config.source === 'none'}
              onClick={() => setRealtimeConnected((v) => !v)}
              className={`rounded-lg px-3.5 py-1.5 font-semibold text-white disabled:opacity-40 ${
                realtimeConnected ? 'bg-rose-600' : 'bg-cyan-600 hover:bg-cyan-500'
              }`}
            >
              {realtimeConnected ? 'Leave Channel' : 'Subscribe Channel'}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              value={realtimeInput}
              onChange={(e) => setRealtimeInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            <button
              type="button"
              disabled={!realtimeConnected}
              onClick={async () => {
                const client = getSupabaseClient();
                if (!client) return;
                let parsed: Record<string, unknown> = { text: realtimeInput };
                try {
                  parsed = JSON.parse(realtimeInput) as Record<string, unknown>;
                } catch {
                  // send raw text wrapped
                }
                await client.channel(realtimeChannel).send({
                  type: 'broadcast',
                  event: 'message',
                  payload: parsed,
                });
                setRealtimeMessages((prev) => [
                  { ts: new Date().toLocaleTimeString(), payload: `Sent: ${JSON.stringify(parsed)}` },
                  ...prev,
                ]);
              }}
              className="rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white disabled:opacity-40"
            >
              Broadcast
            </button>
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] dark:border-[#1E2D45] dark:bg-[#050B16]">
            {realtimeMessages.length === 0 ? (
              <div className="text-slate-500">Subscribe and broadcast a JSON event to verify live Realtime delivery.</div>
            ) : (
              realtimeMessages.map((m, i) => (
                <div key={i}>
                  <span className="text-cyan-500">[{m.ts}]</span> {m.payload}
                </div>
              ))
            )}
          </div>
        </div>
      )}
      {tab === 'sqlite' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Interactive SQLite Lab (Python sqlite3 in Browser)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">
                Run real SQL queries inside an isolated in-memory SQLite database via Pyodide — zero backend setup needed.
              </p>
            </div>
            <button
              type="button"
              disabled={sqliteRunning}
              onClick={() => void runSqliteLab()}
              className="rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {sqliteRunning ? 'Running SQL...' : 'Run SQLite Query'}
            </button>
          </div>
          <textarea
            rows={7}
            value={sqliteScript}
            onChange={(e) => setSqliteScript(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-200"
          />
          {sqliteErr && (
            <pre className="overflow-auto rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 font-mono text-[11px] text-rose-700 dark:text-rose-200">
              {sqliteErr}
            </pre>
          )}
          {sqliteOut && (
            <pre className="overflow-auto rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 font-mono text-[11px] text-emerald-800 dark:text-emerald-200">
              {sqliteOut}
            </pre>
          )}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#1E2D45] dark:bg-[#101D30]">
            <div className="mb-1 font-semibold text-slate-800 dark:text-white">
              Safe Parameterized Python Example (Prevent SQL Injection)
            </div>
            <pre className="overflow-auto font-mono text-[11px] text-cyan-700 dark:text-cyan-300">
              {`cur.execute("SELECT name, score FROM students WHERE score >= ?", (80,))`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
