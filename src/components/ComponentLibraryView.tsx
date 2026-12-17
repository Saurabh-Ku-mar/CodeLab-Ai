import React, { useState } from 'react';
import { Check, Copy, Layers, PlusCircle } from 'lucide-react';
import { useIdeStore } from '../store/useIdeStore';

interface UiComponentSnippet {
  id: string;
  name: string;
  category: 'Navigation' | 'Marketing' | 'Auth' | 'Data';
  description: string;
  html: string;
  tsx: string;
}

const COMPONENT_LIBRARY: UiComponentSnippet[] = [
  {
    id: 'glass-navbar',
    name: 'Responsive Navigation Bar',
    category: 'Navigation',
    description: 'Accessible top bar with brand lockup, links, and primary action button.',
    html: `<header style="display:flex;justify-content:space-between;align-items:center;padding:16px 24px;background:#091426;border-bottom:1px solid #1E2D45;color:#F1F5F9;">
  <a href="#" style="font-weight:700;color:#22D3EE;text-decoration:none;">CodeLab</a>
  <nav style="display:flex;gap:20px;font-size:14px;">
    <a href="#features" style="color:#A8B6C8;text-decoration:none;">Features</a>
    <a href="#pricing" style="color:#A8B6C8;text-decoration:none;">Pricing</a>
    <a href="#docs" style="color:#A8B6C8;text-decoration:none;">Docs</a>
  </nav>
  <a href="#start" style="padding:8px 14px;border-radius:8px;background:#22D3EE;color:#050B16;font-weight:600;text-decoration:none;font-size:13px;">Launch</a>
</header>`,
    tsx: `export function Navbar() {
  return (
    <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-6 py-4 text-slate-100">
      <a href="#" className="font-bold text-cyan-400">CodeLab</a>
      <nav className="flex gap-6 text-sm text-slate-400">
        <a href="#features" className="hover:text-white">Features</a>
        <a href="#pricing" className="hover:text-white">Pricing</a>
        <a href="#docs" className="hover:text-white">Docs</a>
      </nav>
      <a href="#start" className="rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950">Launch</a>
    </header>
  );
}`,
  },
  {
    id: 'hero-cta',
    name: 'Split Product Hero',
    category: 'Marketing',
    description: 'High-contrast product hero with clear hierarchy and dual CTAs.',
    html: `<section style="padding:64px 24px;text-align:center;background:#050B16;color:#F1F5F9;">
  <p style="color:#22D3EE;font-size:13px;font-weight:600;margin:0 0 10px;">Developer Infrastructure</p>
  <h1 style="font-size:40px;line-height:1.1;max-width:680px;margin:0 auto 16px;">Ship web applications without configuration friction.</h1>
  <p style="color:#A8B6C8;max-width:540px;margin:0 auto 24px;">Build visually or in code, run automated security checks, and deploy globally.</p>
  <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
    <a href="#build" style="padding:12px 22px;border-radius:8px;background:#22D3EE;color:#050B16;font-weight:600;text-decoration:none;">Start Building</a>
    <a href="#docs" style="padding:12px 22px;border-radius:8px;border:1px solid #1E2D45;color:#F1F5F9;text-decoration:none;">Documentation</a>
  </div>
</section>`,
    tsx: `export function HeroSection() {
  return (
    <section className="bg-slate-950 px-6 py-16 text-center text-slate-100">
      <p className="text-xs font-semibold text-cyan-400">Developer Infrastructure</p>
      <h1 className="mx-auto mt-3 max-w-2xl text-4xl font-bold tracking-tight">Ship web applications without configuration friction.</h1>
      <p className="mx-auto mt-4 max-w-xl text-sm text-slate-400">Build visually or in code, run automated security checks, and deploy globally.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <a href="#build" className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950">Start Building</a>
        <a href="#docs" className="rounded-lg border border-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200">Documentation</a>
      </div>
    </section>
  );
}`,
  },
  {
    id: 'pricing-grid',
    name: 'Pricing Comparison Grid',
    category: 'Marketing',
    description: 'Two-column transparent pricing layout with tabular numbers.',
    html: `<section style="padding:48px 24px;background:#050B16;color:#F1F5F9;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;max-width:820px;margin:0 auto;">
  <article style="background:#091426;border:1px solid #1E2D45;border-radius:12px;padding:24px;">
    <h2 style="margin:0 0 8px;font-size:18px;">Starter</h2>
    <div style="font-size:28px;font-weight:700;color:#22D3EE;margin-bottom:10px;">$0 / mo</div>
    <p style="color:#A8B6C8;font-size:14px;margin:0;">Local IDE, ZIP export, and static audits.</p>
  </article>
  <article style="background:#091426;border:1px solid #22D3EE;border-radius:12px;padding:24px;">
    <h2 style="margin:0 0 8px;font-size:18px;">Team</h2>
    <div style="font-size:28px;font-weight:700;color:#22D3EE;margin-bottom:10px;">$29 / mo</div>
    <p style="color:#A8B6C8;font-size:14px;margin:0;">Cloud sync, team audit logs, and custom domains.</p>
  </article>
</section>`,
    tsx: `export function PricingGrid() {
  return (
    <section className="mx-auto grid max-w-4xl gap-4 px-6 py-12 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold text-white">Starter</h2>
        <div className="mt-2 text-3xl font-bold text-cyan-400">$0 / mo</div>
        <p className="mt-2 text-sm text-slate-400">Local IDE, ZIP export, and static audits.</p>
      </div>
      <div className="rounded-xl border border-cyan-400 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold text-white">Team</h2>
        <div className="mt-2 text-3xl font-bold text-cyan-400">$29 / mo</div>
        <p className="mt-2 text-sm text-slate-400">Cloud sync, team audit logs, and custom domains.</p>
      </div>
    </section>
  );
}`,
  },
  {
    id: 'auth-card',
    name: 'Accessible Sign-In Card',
    category: 'Auth',
    description: 'Clean dark-navy authentication card with labeled inputs and validation.',
    html: `<form style="max-width:380px;margin:32px auto;padding:24px;border-radius:14px;background:#091426;border:1px solid #1E2D45;color:#F1F5F9;display:flex;flex-direction:column;gap:14px;">
  <h2 style="margin:0;font-size:20px;">Sign in</h2>
  <label style="font-size:13px;">Email <input type="email" required placeholder="you@company.com" style="display:block;width:100%;margin-top:6px;padding:10px;border-radius:8px;border:1px solid rgba(34,211,238,0.35);background:#050B16;color:#F1F5F9;" /></label>
  <label style="font-size:13px;">Password <input type="password" required minlength="8" placeholder="Minimum 8 characters" style="display:block;width:100%;margin-top:6px;padding:10px;border-radius:8px;border:1px solid rgba(34,211,238,0.35);background:#050B16;color:#F1F5F9;" /></label>
  <button type="submit" style="padding:10px;border:none;border-radius:8px;background:#22D3EE;color:#050B16;font-weight:600;cursor:pointer;">Continue</button>
</form>`,
    tsx: `export function AuthCard() {
  return (
    <form className="mx-auto max-w-sm space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6 text-slate-100">
      <h2 className="text-xl font-semibold">Sign in</h2>
      <div>
        <label className="block text-xs text-slate-300">Email</label>
        <input type="email" required className="mt-1 w-full rounded-lg border border-cyan-500/35 bg-slate-950 px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-xs text-slate-300">Password</label>
        <input type="password" required minLength={8} className="mt-1 w-full rounded-lg border border-cyan-500/35 bg-slate-950 px-3 py-2 text-sm" />
      </div>
      <button type="submit" className="w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-semibold text-slate-950">Continue</button>
    </form>
  );
}`,
  },
  {
    id: 'metrics-row',
    name: 'KPI Metrics Grid',
    category: 'Data',
    description: 'Tabular numeric metrics strip for SaaS dashboards.',
    html: `<section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;padding:24px;">
  <div style="background:#091426;border:1px solid #1E2D45;border-radius:10px;padding:16px;color:#F1F5F9;">
    <div style="font-size:12px;color:#A8B6C8;">Active Builds</div>
    <div style="font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:4px;">1,284</div>
  </div>
  <div style="background:#091426;border:1px solid #1E2D45;border-radius:10px;padding:16px;color:#F1F5F9;">
    <div style="font-size:12px;color:#A8B6C8;">Avg Response</div>
    <div style="font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:4px;">38 ms</div>
  </div>
</section>`,
    tsx: `export function KpiRow({ builds = 1284, latencyMs = 38 }: { builds?: number; latencyMs?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="text-xs text-slate-400">Active Builds</div>
        <div className="mt-1 text-2xl font-bold tabular-nums text-white">{builds.toLocaleString()}</div>
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="text-xs text-slate-400">Avg Response</div>
        <div className="mt-1 text-2xl font-bold tabular-nums text-white">{latencyMs} ms</div>
      </div>
    </div>
  );
}`,
  },
];

export const ComponentLibraryView: React.FC = () => {
  const activeProject = useIdeStore((s) => s.activeProject);
  const createFile = useIdeStore((s) => s.createFile);
  const updateFileContent = useIdeStore((s) => s.updateFileContent);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);

  const [category, setCategory] = useState<'All' | UiComponentSnippet['category']>('All');
  const [format, setFormat] = useState<'html' | 'tsx'>('html');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const items =
    category === 'All'
      ? COMPONENT_LIBRARY
      : COMPONENT_LIBRARY.filter((c) => c.category === category);

  const handleCopy = async (item: UiComponentSnippet) => {
    const { copyToClipboard } = await import('../lib/clipboard');
    const code = format === 'html' ? item.html : item.tsx;
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const handleInsertIntoProject = (item: UiComponentSnippet) => {
    if (!activeProject) return;
    if (format === 'tsx') {
      const targetPath = `src/components/${item.id}.tsx`;
      if (activeProject.files.some((f) => f.path === targetPath)) {
        updateFileContent(targetPath, item.tsx);
      } else {
        createFile(targetPath, item.tsx);
      }
      setStatusMsg(`Inserted ${targetPath} into ${activeProject.name}`);
      setActiveSection('playground');
      return;
    }

    const htmlFile =
      activeProject.files.find((f) => f.path === (activeProject.entryHtmlPath || 'index.html')) ||
      activeProject.files.find((f) => f.language === 'html');

    if (htmlFile) {
      const updated = htmlFile.content.includes('</body>')
        ? htmlFile.content.replace('</body>', `${item.html}\n</body>`)
        : `${htmlFile.content}\n${item.html}`;
      updateFileContent(htmlFile.path, updated);
      setStatusMsg(`Appended ${item.name} into ${htmlFile.path}`);
      setActiveSection('playground');
    } else {
      createFile(`components/${item.id}.html`, item.html);
      setStatusMsg(`Created components/${item.id}.html`);
      setActiveSection('playground');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
            <Layers className="h-4 w-4" />
            <span className="text-xs font-semibold">Reusable UI Blocks</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F1F5F9]">
            Component Library
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">
            Copy accessible HTML or React TSX components directly into your active project.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-200/70 p-1 text-xs dark:bg-[#091426]">
            {(['html', 'tsx'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`rounded-md px-3 py-1 font-medium uppercase ${
                  format === fmt
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 dark:text-[#A8B6C8]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1 text-xs dark:bg-[#091426]">
            {(['All', 'Navigation', 'Marketing', 'Auth', 'Data'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1 font-medium ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 dark:text-[#A8B6C8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2D45] dark:bg-[#091426]"
          >
            <div className="border-b border-slate-200 p-4 dark:border-[#1E2D45]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400">
                    {item.category}
                  </span>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {item.name}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInsertIntoProject(item)}
                    className="flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Insert</span>
                  </button>
                </div>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B6C8]">{item.description}</p>
            </div>

            <div className="bg-slate-950 p-3">
              <pre className="max-h-52 overflow-auto font-mono text-[11px] leading-relaxed text-slate-300">
                {format === 'html' ? item.html : item.tsx}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
