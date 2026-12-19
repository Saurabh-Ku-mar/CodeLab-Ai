import React, { useMemo, useState } from 'react';
import { Check, Copy, Loader2, Plus, Play, Send, Trash2 } from 'lucide-react';
import { useIdeStore } from '../store/useIdeStore';

interface KeyValueRow {
  key: string;
  value: string;
}

export const ApiPlaygroundView: React.FC = () => {
  const createFile = useIdeStore((s) => s.createFile);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>('GET');
  const [url, setUrl] = useState('/api/health');
  const [useProxy, setUseProxy] = useState(false);
  const [headers, setHeaders] = useState<KeyValueRow[]>([
    { key: 'Accept', value: 'application/json' },
  ]);
  const [body, setBody] = useState('{\n  "hello": "codelab"\n}');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<{
    status: number;
    durationMs: number;
    headers: Record<string, string>;
    body: string;
  } | null>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const headerRecord = useMemo(() => {
    const out: Record<string, string> = {};
    for (const h of headers) {
      if (h.key.trim()) out[h.key.trim()] = h.value;
    }
    return out;
  }, [headers]);

  const generatedFetchSnippet = useMemo(() => {
    const opts: Record<string, unknown> = { method, headers: headerRecord };
    if (method !== 'GET' && body.trim()) {
      opts.body = body;
    }
    return `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(opts, null, 2)});\nconst data = await response.text();\nconsole.log(response.status, data);`;
  }, [method, url, headerRecord, body]);

  const generatedCurl = useMemo(() => {
    const hFlags = Object.entries(headerRecord)
      .map(([k, v]) => `-H ${JSON.stringify(`${k}: ${v}`)}`)
      .join(' ');
    const bFlag = method !== 'GET' && body.trim() ? `-d ${JSON.stringify(body)}` : '';
    return `curl -X ${method} ${hFlags} ${bFlag} ${JSON.stringify(url)}`.replace(/\s+/g, ' ').trim();
  }, [method, headerRecord, body, url]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || loading) return;
    setLoading(true);
    setError(null);
    const start = performance.now();
    try {
      if (useProxy && /^https?:\/\//i.test(url.trim())) {
        const res = await fetch('/api/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            method,
            url: url.trim(),
            headers: headerRecord,
            body: method !== 'GET' ? body : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Proxy HTTP ${res.status}`);
        setResponse({
          status: data.status,
          durationMs: data.durationMs ?? Math.round(performance.now() - start),
          headers: data.headers || {},
          body: typeof data.body === 'string' ? data.body : JSON.stringify(data.body, null, 2),
        });
      } else {
        const res = await fetch(url.trim(), {
          method,
          headers: headerRecord,
          body: method !== 'GET' && body.trim() ? body : undefined,
        });
        const text = await res.text();
        let formatted = text;
        try {
          formatted = JSON.stringify(JSON.parse(text), null, 2);
        } catch {
          // keep plain text
        }
        const resHeaders: Record<string, string> = {};
        res.headers.forEach((v, k) => {
          resHeaders[k] = v;
        });
        setResponse({
          status: res.status,
          durationMs: Math.round(performance.now() - start),
          headers: resHeaders,
          body: formatted,
        });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Request failed.');
      setResponse(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div>
        <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
          <Send className="h-4 w-4" />
          <span className="text-xs font-semibold">HTTP &amp; REST Testing</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
          API Playground
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
          Send real HTTP requests directly from your browser or via the SSRF-protected server proxy for CORS-restricted public APIs.
        </p>
      </div>

      <form onSubmit={handleSend} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap gap-2">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-semibold dark:border-[#1E2D45] dark:bg-[#050B16]"
          >
            {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="/api/health or https://api.github.com/zen"
            className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16]"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-5 py-2 font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            <span>Send</span>
          </button>
        </div>

        <label className="flex items-center gap-2 text-slate-600 dark:text-[#A8B6C8]">
          <input
            type="checkbox"
            checked={useProxy}
            onChange={(e) => setUseProxy(e.target.checked)}
          />
          <span>Route external HTTPS requests through SSRF-protected <code className="font-mono">/api/proxy</code> (bypasses browser CORS; blocks private IPs)</span>
        </label>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Headers</span>
              <button
                type="button"
                onClick={() => setHeaders((prev) => [...prev, { key: '', value: '' }])}
                className="flex items-center gap-1 text-cyan-600 hover:underline dark:text-cyan-400"
              >
                <Plus className="h-3 w-3" /> Add Header
              </button>
            </div>
            {headers.map((h, i) => (
              <div key={i} className="flex gap-1.5">
                <input
                  value={h.key}
                  onChange={(e) =>
                    setHeaders((prev) =>
                      prev.map((row, idx) => (idx === i ? { ...row, key: e.target.value } : row))
                    )
                  }
                  placeholder="Header name"
                  className="w-1/3 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
                <input
                  value={h.value}
                  onChange={(e) =>
                    setHeaders((prev) =>
                      prev.map((row, idx) => (idx === i ? { ...row, value: e.target.value } : row))
                    )
                  }
                  placeholder="Value"
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
                <button
                  type="button"
                  onClick={() => setHeaders((prev) => prev.filter((_, idx) => idx !== i))}
                  className="rounded p-1.5 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <span className="block font-semibold">Request Body (JSON / Text)</span>
            <textarea
              rows={5}
              disabled={method === 'GET'}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono disabled:opacity-40 dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold">Response</span>
            {response && (
              <span className="font-mono text-cyan-600 dark:text-cyan-400">
                HTTP {response.status} · {response.durationMs} ms
              </span>
            )}
          </div>
          <pre className="max-h-72 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
            {response ? response.body : 'Send a request to inspect real HTTP status, headers, and body.'}
          </pre>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Generated Client Snippets</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const { copyToClipboard } = await import('../lib/clipboard');
                  const ok = await copyToClipboard(generatedCurl);
                  if (ok) {
                    setCopiedCurl(true);
                    setTimeout(() => setCopiedCurl(false), 1500);
                  }
                }}
                className="flex items-center gap-1 rounded border border-slate-200 px-2 py-1 dark:border-[#1E2D45]"
              >
                {copiedCurl ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                <span>Copy cURL</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  createFile('src/api-client.js', generatedFetchSnippet);
                  setActiveSection('playground');
                }}
                className="rounded bg-cyan-600 px-2.5 py-1 font-semibold text-white"
              >
                Save to Project
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                Python (httpx / requests)
              </span>
              <button
                type="button"
                onClick={() => {
                  createFile(
                    'api_client.py',
                    `import os\nimport requests\n\nURL = ${JSON.stringify(url)}\nHEADERS = ${JSON.stringify(headerRecord, null, 4)}\n${method !== 'GET' && body.trim() ? `PAYLOAD = ${JSON.stringify(body)}\n` : ''}\nresponse = requests.request(\n    method=${JSON.stringify(method)},\n    url=URL,\n    headers=HEADERS,\n${method !== 'GET' && body.trim() ? '    data=PAYLOAD,\n' : ''}    timeout=10,\n)\nresponse.raise_for_status()\nprint(response.status_code, response.text[:500])\n`
                  );
                  setActiveSection('playground');
                }}
                className="rounded border border-cyan-500/40 px-2 py-0.5 text-[11px] font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-cyan-300"
              >
                Save api_client.py
              </button>
            </div>
            <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
              {`import requests\n\nresp = requests.${method.toLowerCase()}(\n    ${JSON.stringify(url)},\n    headers=${JSON.stringify(headerRecord)},\n${method !== 'GET' && body.trim() ? `    data=${JSON.stringify(body)},\n` : ''}    timeout=10,\n)\nprint(resp.status_code, resp.text[:300])`}
            </pre>
          </div>
          <pre className="max-h-32 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-cyan-200">
            {generatedFetchSnippet}
          </pre>
          <pre className="max-h-24 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
            {generatedCurl}
          </pre>
        </div>
      </div>
    </div>
  );
};
