import React, { useMemo, useState } from 'react';
import { diffLines } from 'diff';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Check, Copy, Search } from 'lucide-react';
import { copyToClipboard } from '../lib/clipboard';
import { validateCss, validateHtml, validateJson } from '../lib/diagnostics';
import { decodeHtmlEntities, encodeHtmlEntities, formatCode, minifyCode } from '../lib/formatter';
import { useIdeStore } from '../store/useIdeStore';
import type { SupportedLanguage } from '../types/ide';

type ToolId =
  | 'json'
  | 'formatter'
  | 'minifier'
  | 'html-validator'
  | 'css-diagnostics'
  | 'error-inspector'
  | 'regex'
  | 'markdown'
  | 'color'
  | 'base64'
  | 'url'
  | 'timestamp'
  | 'entities'
  | 'diff'
  | 'search'
  | 'console-ref'
  | 'responsive-ref';

const TOOL_LIST: Array<{ id: ToolId; label: string }> = [
  { id: 'json', label: 'JSON Formatter & Validator' },
  { id: 'formatter', label: 'Code Formatter' },
  { id: 'minifier', label: 'Code Minifier' },
  { id: 'html-validator', label: 'HTML Validator' },
  { id: 'css-diagnostics', label: 'CSS Diagnostics' },
  { id: 'error-inspector', label: 'Error Inspector' },
  { id: 'regex', label: 'Regex Tester' },
  { id: 'markdown', label: 'Markdown Preview' },
  { id: 'color', label: 'Color & Contrast Picker' },
  { id: 'base64', label: 'Base64 Encoder/Decoder' },
  { id: 'url', label: 'URL Encoder/Decoder' },
  { id: 'timestamp', label: 'Timestamp Converter' },
  { id: 'entities', label: 'HTML Entity Encoder/Decoder' },
  { id: 'diff', label: 'Diff Viewer' },
  { id: 'search', label: 'Project Code Search' },
  { id: 'console-ref', label: 'JavaScript Console' },
  { id: 'responsive-ref', label: 'Responsive Preview' },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export const DevToolsView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const consoleEntries = useIdeStore((s) => s.consoleEntries);
  const problems = useIdeStore((s) => s.problems);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);
  const setBottomTab = useIdeStore((s) => s.setBottomTab);
  const setActiveFile = useIdeStore((s) => s.setActiveFile);

  const [tool, setTool] = useState<ToolId>('json');

  // Tool states
  const [jsonInput, setJsonInput] = useState('{"name":"CodeLab AI","version":1,"features":["IDE","Pyodide"]}');
  const [fmtLang, setFmtLang] = useState<SupportedLanguage>('javascript');
  const [fmtInput, setFmtInput] = useState('function greet(name){return "Hello "+name;}');
  const [fmtError, setFmtError] = useState<string | null>(null);
  const [minLang, setMinLang] = useState<'html' | 'css' | 'javascript' | 'json'>('css');
  const [minInput, setMinInput] = useState('/* Primary card */\n.card {\n  padding: 16px;\n  color: #f1f5f9;\n}');
  const [htmlInput, setHtmlInput] = useState('<div id="main">\n  <img src="banner.png">\n  <p>Hello world\n</div>');
  const [cssInput, setCssInput] = useState('.btn { color: #22d3ee; }\n.empty { }\n.broken { margin: 8px;');
  const [errorTrace, setErrorTrace] = useState('TypeError: Cannot read properties of undefined (reading "map")\n    at App (App.tsx:24:18)\n    at renderWithHooks (react-dom.js:120:5)');
  const [regexPattern, setRegexPattern] = useState('([a-zA-Z0-9._-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [regexFlags, setRegexFlags] = useState('g');
  const [regexTestStr, setRegexTestStr] = useState('Contact ops@codelab.dev or security@example.org for details.');
  const [mdInput, setMdInput] = useState('# Markdown Live Preview\n\nWrite **GFM Markdown** with `inline code`.\n\n- Sanitized with DOMPurify\n- Instant rendering');
  const [fgColor, setFgColor] = useState('#22D3EE');
  const [bgColor, setBgColor] = useState('#050B16');
  const [b64Plain, setB64Plain] = useState('Private workspace token');
  const [b64Encoded, setB64Encoded] = useState('UHJpdmF0ZSB3b3Jrc3BhY2UgdG9rZW4=');
  const [urlPlain, setUrlPlain] = useState('https://codelab.dev/search?q=react hooks&lang=tsx');
  const [urlEncoded, setUrlEncoded] = useState('https%3A%2F%2Fcodelab.dev%2Fsearch%3Fq%3Dreact%20hooks%26lang%3Dtsx');
  const [tsInput, setTsInput] = useState(String(Math.floor(Date.now() / 1000)));
  const [entityPlain, setEntityPlain] = useState('<script>alert("xss")</script>');
  const [entityEncoded, setEntityEncoded] = useState('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  const [diffA, setDiffA] = useState('const port = 3000;\nconst host = "localhost";\nconsole.log(port);');
  const [diffB, setDiffB] = useState('const port = Number(process.env.PORT) || 3000;\nconst host = "0.0.0.0";\nconsole.log(host, port);');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCase, setSearchCase] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1400);
    }
  };

  // Computations
  const jsonResult = useMemo(() => {
    const errs = validateJson(jsonInput, 'input.json');
    if (errs.length > 0) return { valid: false, error: errs[0].message, formatted: '' };
    try {
      return { valid: true, error: '', formatted: JSON.stringify(JSON.parse(jsonInput), null, 2) };
    } catch (e: unknown) {
      return { valid: false, error: e instanceof Error ? e.message : 'Invalid JSON', formatted: '' };
    }
  }, [jsonInput]);

  const htmlProblems = useMemo(() => validateHtml(htmlInput, 'snippet.html'), [htmlInput]);
  const cssProblems = useMemo(() => validateCss(cssInput, 'snippet.css'), [cssInput]);

  const regexOutput = useMemo(() => {
    if (!regexPattern) return { matches: [] as Array<{ match: string; index: number; groups: string[] }>, error: '' };
    try {
      const safeFlags = regexFlags.includes('g') ? regexFlags : `${regexFlags}g`;
      const rx = new RegExp(regexPattern, safeFlags);
      const matches: Array<{ match: string; index: number; groups: string[] }> = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = rx.exec(regexTestStr)) !== null && guard < 200) {
        matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
        if (m[0].length === 0) rx.lastIndex++;
        guard++;
      }
      return { matches, error: '' };
    } catch (e: unknown) {
      return { matches: [], error: e instanceof Error ? e.message : 'Invalid RegExp' };
    }
  }, [regexPattern, regexFlags, regexTestStr]);

  const markdownHtml = useMemo(() => {
    const raw = marked.parse(mdInput, { async: false }) as string;
    return DOMPurify.sanitize(raw);
  }, [mdInput]);

  const colorStats = useMemo(() => {
    const rgbFg = hexToRgb(fgColor);
    const rgbBg = hexToRgb(bgColor);
    const hslFg = rgbToHsl(...rgbFg);
    const l1 = relativeLuminance(rgbFg);
    const l2 = relativeLuminance(rgbBg);
    const contrast = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return {
      rgb: `rgb(${rgbFg.join(', ')})`,
      hsl: `hsl(${hslFg[0]}, ${hslFg[1]}%, ${hslFg[2]}%)`,
      contrast: contrast.toFixed(2),
      aaNormal: contrast >= 4.5,
      aaLarge: contrast >= 3.0,
      aaaNormal: contrast >= 7.0,
    };
  }, [fgColor, bgColor]);

  const parsedTimestamp = useMemo(() => {
    const num = Number(tsInput.trim());
    if (!tsInput.trim() || Number.isNaN(num)) {
      const d = new Date(tsInput);
      if (Number.isNaN(d.getTime())) return null;
      return {
        seconds: Math.floor(d.getTime() / 1000),
        ms: d.getTime(),
        iso: d.toISOString(),
        local: d.toLocaleString(),
      };
    }
    const ms = Math.abs(num) < 1e12 ? num * 1000 : num;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    return {
      seconds: Math.floor(ms / 1000),
      ms,
      iso: d.toISOString(),
      local: d.toLocaleString(),
    };
  }, [tsInput]);

  const projectSearchHits = useMemo(() => {
    if (!activeProject || !searchQuery.trim()) return [];
    const q = searchCase ? searchQuery : searchQuery.toLowerCase();
    const hits: Array<{ filePath: string; line: number; text: string }> = [];
    for (const file of activeProject.files) {
      const lines = file.content.split('\n');
      lines.forEach((lineText, idx) => {
        const hay = searchCase ? lineText : lineText.toLowerCase();
        if (hay.includes(q)) {
          hits.push({ filePath: file.path, line: idx + 1, text: lineText.trim() });
        }
      });
    }
    return hits.slice(0, 150);
  }, [activeProject, searchQuery, searchCase]);

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-6 p-4 md:flex-row md:p-6">
      {/* Tool Sidebar */}
      <aside className="w-full shrink-0 md:w-64">
        <h1 className="mb-3 text-lg font-semibold text-slate-900 dark:text-[#F1F5F9]">
          Developer Tools
        </h1>
        <div className="flex gap-1.5 overflow-x-auto pb-2 md:flex-col md:overflow-visible md:pb-0">
          {TOOL_LIST.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                tool === item.id
                  ? 'bg-cyan-500/15 text-cyan-700 ring-1 ring-cyan-500/30 dark:text-cyan-300'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </aside>

      {/* Active Tool Workspace */}
      <section className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        {tool === 'json' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">JSON Formatter & Validator</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => jsonResult.valid && setJsonInput(jsonResult.formatted)}
                  disabled={!jsonResult.valid}
                  className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
                >
                  Format JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (jsonResult.valid) setJsonInput(minifyCode(jsonInput, 'json'));
                  }}
                  disabled={!jsonResult.valid}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-[#1E2D45]"
                >
                  Minify
                </button>
              </div>
            </div>
            <textarea
              rows={10}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            <div className={`text-xs font-medium ${jsonResult.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {jsonResult.valid ? 'Valid JSON document' : `Invalid JSON: ${jsonResult.error}`}
            </div>
          </div>
        )}

        {tool === 'formatter' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Code Formatter</h2>
              <div className="flex items-center gap-2">
                <select
                  value={fmtLang}
                  onChange={(e) => {
                    setFmtLang(e.target.value as SupportedLanguage);
                    setFmtError(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="html">HTML</option>
                  <option value="css">CSS</option>
                  <option value="json">JSON</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      setFmtError(null);
                      setFmtInput(formatCode(fmtInput, fmtLang, fmtLang === 'python' ? 4 : 2));
                    } catch (err: unknown) {
                      setFmtError(err instanceof Error ? err.message : 'Unable to parse or format code.');
                    }
                  }}
                  className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Beautify Code
                </button>
              </div>
            </div>
            <textarea
              rows={12}
              value={fmtInput}
              onChange={(e) => {
                setFmtInput(e.target.value);
                if (fmtError) setFmtError(null);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            {fmtError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Format error: {fmtError}
              </p>
            )}
          </div>
        )}

        {tool === 'minifier' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Code Minifier</h2>
              <select
                value={minLang}
                onChange={(e) => setMinLang(e.target.value as 'html' | 'css' | 'javascript' | 'json')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]"
              >
                <option value="css">CSS</option>
                <option value="html">HTML</option>
                <option value="javascript">JavaScript</option>
                <option value="json">JSON</option>
              </select>
            </div>
            <textarea
              rows={6}
              value={minInput}
              onChange={(e) => setMinInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            {(() => {
              let out = '';
              let err = '';
              try {
                out = minifyCode(minInput, minLang);
              } catch (e: unknown) {
                err = e instanceof Error ? e.message : 'Minification error';
              }
              return (
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-[#718096]">
                    <span>Minified Output ({out.length} bytes vs {minInput.length} bytes)</span>
                    <button type="button" onClick={() => void copyText('min', out)} className="text-cyan-600 dark:text-cyan-400">
                      {copiedId === 'min' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="max-h-48 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs whitespace-pre-wrap break-all dark:border-[#1E2D45] dark:bg-[#050B16]">
                    {err || out}
                  </pre>
                </div>
              );
            })()}
          </div>
        )}

        {tool === 'html-validator' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">HTML Validator</h2>
            <textarea
              rows={8}
              value={htmlInput}
              onChange={(e) => setHtmlInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            <div className="space-y-1.5 text-xs">
              {htmlProblems.length === 0 ? (
                <p className="text-emerald-600 dark:text-emerald-400">No HTML structure or accessibility issues found.</p>
              ) : (
                htmlProblems.map((p) => (
                  <div key={p.id} className="rounded-md border border-slate-200 px-3 py-2 dark:border-[#1E2D45]">
                    <span className="font-mono text-amber-600 dark:text-amber-400">Line {p.line}:{p.column}</span> — {p.message}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tool === 'css-diagnostics' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">CSS Diagnostics</h2>
            <textarea
              rows={8}
              value={cssInput}
              onChange={(e) => setCssInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            <div className="space-y-1.5 text-xs">
              {cssProblems.length === 0 ? (
                <p className="text-emerald-600 dark:text-emerald-400">No CSS brace or empty-ruleset issues found.</p>
              ) : (
                cssProblems.map((p) => (
                  <div key={p.id} className="rounded-md border border-slate-200 px-3 py-2 dark:border-[#1E2D45]">
                    <span className="font-mono text-rose-600 dark:text-rose-400">Line {p.line}:{p.column}</span> — {p.message}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tool === 'error-inspector' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Error & Stack Trace Inspector</h2>
            <textarea
              rows={5}
              value={errorTrace}
              onChange={(e) => setErrorTrace(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            <div className="space-y-2 text-xs">
              <div className="font-medium text-slate-700 dark:text-[#A8B6C8]">Parsed Stack Frames</div>
              {errorTrace.split('\n').slice(1).map((line, i) => {
                const match = /at\s+([^\s(]+)\s*\(?([^:)]+):(\d+):(\d+)\)?/.exec(line);
                if (!match) return null;
                return (
                  <div key={i} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 font-mono dark:border-[#1E2D45]">
                    <span>{match[1]}</span>
                    <span className="text-cyan-600 dark:text-cyan-400">{match[2]}:{match[3]}:{match[4]}</span>
                  </div>
                );
              })}
              <div className="pt-2 font-medium text-slate-700 dark:text-[#A8B6C8]">
                Active Project Diagnostics ({problems.length})
              </div>
              {problems.length === 0 ? (
                <p className="text-slate-500 dark:text-[#718096]">No active project problems.</p>
              ) : (
                problems.map((p) => (
                  <div key={p.id} className="rounded-md border border-slate-200 px-3 py-2 dark:border-[#1E2D45]">
                    <span className="font-mono">{p.filePath}:{p.line}</span> — {p.message}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tool === 'regex' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Regular Expression Tester</h2>
            <div className="flex gap-2">
              <input
                value={regexPattern}
                onChange={(e) => setRegexPattern(e.target.value)}
                placeholder="Pattern"
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
              <input
                value={regexFlags}
                onChange={(e) => setRegexFlags(e.target.value)}
                placeholder="Flags"
                className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>
            <textarea
              rows={4}
              value={regexTestStr}
              onChange={(e) => setRegexTestStr(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            {regexOutput.error ? (
              <p className="text-xs text-rose-500">{regexOutput.error}</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                <div className="font-medium">{regexOutput.matches.length} matches found</div>
                {regexOutput.matches.map((m, idx) => (
                  <div key={idx} className="rounded border border-slate-200 px-3 py-1.5 font-mono dark:border-[#1E2D45]">
                    Match #{idx + 1} at index {m.index}: <strong>{m.match}</strong>
                    {m.groups.length > 0 && ` | Groups: [${m.groups.join(', ')}]`}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tool === 'markdown' && (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h2 className="mb-2 text-base font-semibold">Markdown Source</h2>
              <textarea
                rows={14}
                value={mdInput}
                onChange={(e) => setMdInput(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>
            <div>
              <h2 className="mb-2 text-base font-semibold">Sanitized Preview</h2>
              <div
                className="prose prose-sm max-w-none rounded-lg border border-slate-200 p-4 dark:prose-invert dark:border-[#1E2D45]"
                dangerouslySetInnerHTML={{ __html: markdownHtml }}
              />
            </div>
          </div>
        )}

        {tool === 'color' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Color Converter & WCAG Contrast Checker</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-[#1E2D45]">
                <label className="block text-xs font-medium">Foreground Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-9 w-12 rounded border-0 bg-transparent" />
                  <input value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="flex-1 rounded border border-slate-200 px-2 py-1 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]" />
                </div>
                <div className="font-mono text-xs text-slate-600 dark:text-[#A8B6C8]">{colorStats.rgb} · {colorStats.hsl}</div>
              </div>
              <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-[#1E2D45]">
                <label className="block text-xs font-medium">Background Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-9 w-12 rounded border-0 bg-transparent" />
                  <input value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="flex-1 rounded border border-slate-200 px-2 py-1 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]" />
                </div>
              </div>
            </div>
            <div className="rounded-lg p-6 text-center" style={{ backgroundColor: bgColor, color: fgColor }}>
              <p className="text-lg font-semibold">Contrast Ratio: {colorStats.contrast}:1</p>
              <p className="mt-1 text-xs">
                AA Normal (4.5:1): {colorStats.aaNormal ? 'Pass' : 'Fail'} · AA Large (3:1): {colorStats.aaLarge ? 'Pass' : 'Fail'} · AAA (7:1): {colorStats.aaaNormal ? 'Pass' : 'Fail'}
              </p>
            </div>
          </div>
        )}

        {tool === 'base64' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Base64 Encoder / Decoder (UTF-8)</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Plain Text</label>
                <textarea
                  rows={6}
                  value={b64Plain}
                  onChange={(e) => {
                    const val = e.target.value;
                    setB64Plain(val);
                    try {
                      const bytes = new TextEncoder().encode(val);
                      let bin = '';
                      bytes.forEach((b) => (bin += String.fromCharCode(b)));
                      setB64Encoded(btoa(bin));
                    } catch {
                      // ignore
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Base64</label>
                <textarea
                  rows={6}
                  value={b64Encoded}
                  onChange={(e) => {
                    const val = e.target.value;
                    setB64Encoded(val);
                    try {
                      const bin = atob(val.trim());
                      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
                      setB64Plain(new TextDecoder().decode(bytes));
                    } catch {
                      // keep plain until valid base64
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>
            </div>
          </div>
        )}

        {tool === 'url' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">URL Encoder / Decoder</h2>
            <div>
              <label className="mb-1 block text-xs font-medium">Decoded URL</label>
              <textarea
                rows={3}
                value={urlPlain}
                onChange={(e) => {
                  setUrlPlain(e.target.value);
                  setUrlEncoded(encodeURIComponent(e.target.value));
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Encoded Component</label>
              <textarea
                rows={3}
                value={urlEncoded}
                onChange={(e) => {
                  setUrlEncoded(e.target.value);
                  try {
                    setUrlPlain(decodeURIComponent(e.target.value));
                  } catch {
                    // ignore partial escape sequence
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>
          </div>
        )}

        {tool === 'timestamp' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Timestamp Converter</h2>
              <button
                type="button"
                onClick={() => setTsInput(String(Math.floor(Date.now() / 1000)))}
                className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Use Current Time
              </button>
            </div>
            <input
              value={tsInput}
              onChange={(e) => setTsInput(e.target.value)}
              placeholder="Unix seconds, milliseconds, or ISO date string"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
            />
            {parsedTimestamp ? (
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded border border-slate-200 p-3 font-mono dark:border-[#1E2D45]">Seconds: {parsedTimestamp.seconds}</div>
                <div className="rounded border border-slate-200 p-3 font-mono dark:border-[#1E2D45]">Milliseconds: {parsedTimestamp.ms}</div>
                <div className="rounded border border-slate-200 p-3 font-mono dark:border-[#1E2D45]">ISO 8601: {parsedTimestamp.iso}</div>
                <div className="rounded border border-slate-200 p-3 font-mono dark:border-[#1E2D45]">Local: {parsedTimestamp.local}</div>
              </div>
            ) : (
              <p className="text-xs text-rose-500">Enter a valid Unix timestamp or ISO date string.</p>
            )}
          </div>
        )}

        {tool === 'entities' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">HTML Entity Encoder / Decoder</h2>
            <p className="text-xs text-slate-500 dark:text-[#718096]">
              Edit either box for two-way encoding or decoding (supports named, decimal, and hex entities).
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Plain / Decoded Text</span>
                  <button
                    type="button"
                    onClick={() => void copyText('ent-plain', entityPlain)}
                    className="text-cyan-600 dark:text-cyan-400"
                  >
                    {copiedId === 'ent-plain' ? <Check className="inline h-3.5 w-3.5" /> : <Copy className="inline h-3.5 w-3.5" />} Copy
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={entityPlain}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEntityPlain(next);
                    setEntityEncoded(encodeHtmlEntities(next));
                  }}
                  aria-label="Plain text for HTML entity encoding"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Encoded HTML Entities</span>
                  <button
                    type="button"
                    onClick={() => void copyText('ent-enc', entityEncoded)}
                    className="text-cyan-600 dark:text-cyan-400"
                  >
                    {copiedId === 'ent-enc' ? <Check className="inline h-3.5 w-3.5" /> : <Copy className="inline h-3.5 w-3.5" />} Copy
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={entityEncoded}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEntityEncoded(next);
                    setEntityPlain(decodeHtmlEntities(next));
                  }}
                  aria-label="Encoded HTML entities for decoding"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
                />
              </div>
            </div>
          </div>
        )}

        {tool === 'diff' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Diff Viewer</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <textarea
                rows={6}
                value={diffA}
                onChange={(e) => setDiffA(e.target.value)}
                aria-label="Original text"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
              <textarea
                rows={6}
                value={diffB}
                onChange={(e) => setDiffB(e.target.value)}
                aria-label="Modified text"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]"
              />
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]">
              {diffLines(diffA, diffB).map((part, i) => (
                <pre
                  key={i}
                  className={`whitespace-pre-wrap px-1.5 ${
                    part.added
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : part.removed
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'text-slate-600 dark:text-[#A8B6C8]'
                  }`}
                >
                  {part.added ? '+ ' : part.removed ? '- ' : '  '}
                  {part.value}
                </pre>
              ))}
            </div>
          </div>
        )}

        {tool === 'search' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold">Cross-File Project Code Search</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#1E2D45] dark:bg-[#050B16]">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search across all files in active project..."
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={searchCase} onChange={(e) => setSearchCase(e.target.checked)} />
                <span>Match case</span>
              </label>
            </div>
            <div className="space-y-1 text-xs">
              {projectSearchHits.length === 0 ? (
                <p className="text-slate-500 dark:text-[#718096]">
                  {searchQuery ? 'No matches found.' : 'Enter a query to search files in your active project.'}
                </p>
              ) : (
                projectSearchHits.map((hit, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveFile(hit.filePath);
                      setActiveSection('playground');
                    }}
                    className="flex w-full items-center justify-between gap-4 rounded border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 dark:border-[#1E2D45] dark:hover:bg-[#101D30]"
                  >
                    <span className="truncate font-mono">{hit.text}</span>
                    <span className="shrink-0 font-mono text-cyan-600 dark:text-cyan-400">
                      {hit.filePath}:{hit.line}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {tool === 'console-ref' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Workspace JavaScript Console</h2>
              <button
                type="button"
                onClick={() => {
                  setBottomTab('console');
                  setActiveSection('playground');
                }}
                className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Open Interactive REPL in Playground
              </button>
            </div>
            <div className="max-h-80 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-[#1E2D45] dark:bg-[#050B16]">
              {consoleEntries.length === 0 ? (
                <p className="text-slate-500">No console messages recorded yet.</p>
              ) : (
                consoleEntries.map((c) => (
                  <div key={c.id} className="border-b border-slate-200/60 py-1 dark:border-[#1E2D45]">
                    [{c.level}] {c.args.join(' ')}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tool === 'responsive-ref' && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Responsive Viewport Preview</h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
              Test Mobile (375px), Mobile Large (430px), Tablet (768px), Laptop (1024px), Desktop (1440px), and custom viewport dimensions directly inside the Playground preview toolbar.
            </p>
            <button
              type="button"
              onClick={() => setActiveSection('playground')}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              Launch Responsive Preview
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
