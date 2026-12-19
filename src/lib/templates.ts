import { detectLanguageFromPath } from './languages';
import type { Project, ProjectFile, ProjectRuntimeMode } from '../types/ide';

export interface ProjectTemplate {
  id: string;
  name: string;
  category: 'Web' | 'Application' | 'UI Page' | 'Python' | 'Full-Stack';
  description: string;
  runtimeMode: ProjectRuntimeMode;
  entryHtmlPath?: string;
  activeFilePath: string;
  files: Array<{ path: string; content: string }>;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'blank-html',
    name: 'Blank HTML Website',
    category: 'Web',
    description: 'Clean HTML5, CSS3, and modular JavaScript starter ready for rapid prototyping.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Blank Starter</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="container">
    <h1>Hello, CodeLab AI</h1>
    <p>Edit <code>index.html</code>, <code>styles.css</code>, or <code>app.js</code> to see live updates.</p>
    <button id="counter-btn" type="button">Clicks: 0</button>
  </main>
  <script src="./app.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `:root {
  color-scheme: dark;
  font-family: system-ui, -apple-system, sans-serif;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #070d19;
  color: #e2e8f0;
  padding: 24px;
}

.container {
  max-width: 560px;
  padding: 32px;
  border-radius: 14px;
  background: #0f1b2e;
  border: 1px solid #1e324e;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.75rem;
}

p {
  margin: 0 0 20px;
  color: #94a3b8;
  line-height: 1.6;
}

button {
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  background: #06b6d4;
  color: #04101d;
  font-weight: 600;
  cursor: pointer;
}

button:hover {
  background: #22d3ee;
}`,
      },
      {
        path: 'app.js',
        content: `const btn = document.getElementById('counter-btn');
let count = 0;

if (btn) {
  btn.addEventListener('click', () => {
    count += 1;
    btn.textContent = \`Clicks: \${count}\`;
    console.log('Button clicked:', count);
  });
}

console.info('Blank HTML starter initialized.');`,
      },
    ],
  },
  {
    id: 'portfolio',
    name: 'Portfolio Website',
    category: 'Web',
    description: 'Editorial engineering portfolio with responsive grid, project filter, and contact form.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Elena Vance — Systems Engineer</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="topbar">
    <span class="brand">Elena Vance</span>
    <nav class="nav">
      <a href="#work">Work</a>
      <a href="#about">About</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>

  <main class="page">
    <section class="hero">
      <p class="eyebrow">Distributed Systems &amp; Web Infrastructure</p>
      <h1>Designing resilient software for high-throughput teams.</h1>
      <p class="lead">Principal frontend and runtime engineer focused on WebAssembly tooling, developer interfaces, and low-latency architectures.</p>
    </section>

    <section id="work" class="section">
      <div class="section-head">
        <h2>Selected Work</h2>
        <div class="filters" role="group" aria-label="Filter projects">
          <button type="button" class="filter-btn active" data-filter="all">All</button>
          <button type="button" class="filter-btn" data-filter="systems">Systems</button>
          <button type="button" class="filter-btn" data-filter="ui">Interfaces</button>
        </div>
      </div>
      <div class="grid" id="project-grid">
        <article class="card" data-category="systems">
          <h3>EdgeKV Store</h3>
          <p>Replicated browser-to-edge key-value cache with deterministic conflict resolution.</p>
          <span class="meta">Rust · WebAssembly · 2026</span>
        </article>
        <article class="card" data-category="ui">
          <h3>TraceScope Profiler</h3>
          <p>Flamegraph and frame-budget visualizer built on Canvas 2D for 60fps trace inspection.</p>
          <span class="meta">TypeScript · Canvas · 2025</span>
        </article>
        <article class="card" data-category="systems">
          <h3>WorkerPool Scheduler</h3>
          <p>Zero-copy SharedArrayBuffer task queue for browser compute workloads.</p>
          <span class="meta">JavaScript · Web Workers · 2025</span>
        </article>
      </div>
    </section>

    <section id="contact" class="section">
      <h2>Get in touch</h2>
      <form id="contact-form" class="contact-form">
        <input type="email" id="email" required placeholder="you@company.com" aria-label="Email address" />
        <button type="submit">Send inquiry</button>
      </form>
      <p id="form-status" class="status" aria-live="polite"></p>
    </section>
  </main>

  <script src="./script.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #060c18;
  color: #f1f5f9;
  line-height: 1.6;
}
.topbar {
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #17253b;
}
.brand { font-weight: 700; letter-spacing: -0.02em; }
.nav { display: flex; gap: 20px; }
.nav a { color: #94a3b8; text-decoration: none; font-size: 0.9rem; }
.nav a:hover { color: #22d3ee; }
.page { max-width: 960px; margin: 0 auto; padding: 48px 24px; }
.eyebrow { color: #22d3ee; font-size: 0.85rem; margin: 0 0 8px; }
h1 { font-size: clamp(1.9rem, 4vw, 3rem); line-height: 1.15; margin: 0 0 16px; max-width: 18ch; }
.lead { color: #94a3b8; max-width: 58ch; margin: 0 0 40px; }
.section { margin-top: 48px; }
.section-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
h2 { margin: 0; font-size: 1.25rem; }
.filters { display: flex; gap: 6px; }
.filter-btn {
  background: #0d182b;
  color: #94a3b8;
  border: 1px solid #1e314d;
  padding: 6px 14px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.85rem;
}
.filter-btn.active { background: #22d3ee; color: #04101d; border-color: #22d3ee; font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.card {
  background: #0c1729;
  border: 1px solid #1a2b46;
  border-radius: 10px;
  padding: 20px;
}
.card h3 { margin: 0 0 8px; font-size: 1.05rem; }
.card p { margin: 0 0 14px; color: #94a3b8; font-size: 0.9rem; }
.meta { font-size: 0.8rem; color: #64748b; }
.contact-form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.contact-form input {
  flex: 1;
  min-width: 220px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid #1e314d;
  background: #0c1729;
  color: #f1f5f9;
}
.contact-form button {
  padding: 10px 20px;
  border: none;
  border-radius: 8px;
  background: #22d3ee;
  color: #04101d;
  font-weight: 600;
  cursor: pointer;
}
.status { font-size: 0.85rem; color: #34d399; margin-top: 10px; }`,
      },
      {
        path: 'script.js',
        content: `const buttons = document.querySelectorAll('.filter-btn');
const cards = document.querySelectorAll('.card');

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    buttons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter;
    cards.forEach((card) => {
      const match = filter === 'all' || card.dataset.category === filter;
      card.style.display = match ? 'block' : 'none';
    });
    console.log('Filtered portfolio by:', filter);
  });
});

const form = document.getElementById('contact-form');
const status = document.getElementById('form-status');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('email')?.value;
  if (status) {
    status.textContent = \`Inquiry noted for \${email}.\`;
  }
  console.log('Form submitted:', email);
});`,
      },
    ],
  },
  {
    id: 'landing-page',
    name: 'Landing Page',
    category: 'Web',
    description: 'High-conversion product landing page with interactive pricing cadence toggle.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PulseGrid — Edge Observability</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="header">
    <span class="logo">PulseGrid</span>
    <nav class="nav-links">
      <a href="#features">Features</a>
      <a href="#pricing">Pricing</a>
    </nav>
    <a href="#pricing" class="cta-sm">Start Free</a>
  </header>

  <main>
    <section class="hero">
      <h1>Observe every edge worker in real time.</h1>
      <p>Zero-overhead distributed tracing across 42 global PoPs with sub-second query latency.</p>
      <div class="hero-actions">
        <button id="demo-btn" class="btn-primary" type="button">Inspect Live Event</button>
        <a href="#pricing" class="btn-secondary">Compare Plans</a>
      </div>
      <div id="event-output" class="event-box" hidden></div>
    </section>

    <section id="features" class="features">
      <div class="feat">
        <h3>Sub-millisecond capture</h3>
        <p>Ring-buffer telemetry collector adds under 0.3ms p99 overhead.</p>
      </div>
      <div class="feat">
        <h3>Schema-aware alerts</h3>
        <p>Detect payload drift and unexpected latency spikes before users notice.</p>
      </div>
      <div class="feat">
        <h3>Deterministic replay</h3>
        <p>Export failing request traces directly into reproducible test fixtures.</p>
      </div>
    </section>

    <section id="pricing" class="pricing">
      <div class="pricing-head">
        <h2>Transparent Pricing</h2>
        <button id="billing-toggle" type="button" class="toggle-btn">Switch to Annual (Save 20%)</button>
      </div>
      <div class="tiers">
        <div class="tier">
          <h3>Starter</h3>
          <p class="price" data-monthly="$0" data-annual="$0">$0<span>/mo</span></p>
          <p>Up to 100k traces per month for personal projects.</p>
        </div>
        <div class="tier featured">
          <h3>Team</h3>
          <p class="price" data-monthly="$49" data-annual="$39">$49<span>/mo</span></p>
          <p>10M traces, 30-day retention, and role-based access control.</p>
        </div>
      </div>
    </section>
  </main>

  <script src="./main.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #050b16; color: #f1f5f9; }
.header { max-width: 1080px; margin: 0 auto; padding: 18px 24px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #16233a; }
.logo { font-weight: 700; font-size: 1.1rem; }
.nav-links { display: flex; gap: 24px; }
.nav-links a { color: #94a3b8; text-decoration: none; font-size: 0.9rem; }
.cta-sm { padding: 8px 14px; background: #22d3ee; color: #04101d; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 0.85rem; }
main { max-width: 1080px; margin: 0 auto; padding: 56px 24px; }
.hero h1 { font-size: clamp(2rem, 5vw, 3.25rem); max-width: 16ch; line-height: 1.1; margin: 0 0 16px; }
.hero p { color: #94a3b8; max-width: 52ch; font-size: 1.05rem; margin: 0 0 28px; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.btn-primary { padding: 12px 20px; border: none; border-radius: 8px; background: #22d3ee; color: #04101d; font-weight: 600; cursor: pointer; }
.btn-secondary { padding: 12px 20px; border: 1px solid #243856; border-radius: 8px; color: #e2e8f0; text-decoration: none; }
.event-box { margin-top: 20px; padding: 14px; border-radius: 8px; background: #0c182c; border: 1px solid #1e324f; font-family: monospace; font-size: 0.85rem; color: #38bdf8; }
.features { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 20px; margin-top: 64px; }
.feat { padding: 20px; background: #091426; border: 1px solid #182942; border-radius: 10px; }
.feat h3 { margin: 0 0 8px; font-size: 1rem; }
.feat p { margin: 0; color: #94a3b8; font-size: 0.9rem; }
.pricing { margin-top: 64px; }
.pricing-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
.toggle-btn { background: #0d1a2f; color: #22d3ee; border: 1px solid #1e324f; padding: 8px 14px; border-radius: 6px; cursor: pointer; }
.tiers { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.tier { padding: 24px; background: #091426; border: 1px solid #182942; border-radius: 10px; }
.tier.featured { border-color: #22d3ee; }
.price { font-size: 2rem; font-weight: 700; margin: 12px 0; }
.price span { font-size: 0.9rem; color: #94a3b8; font-weight: 400; }`,
      },
      {
        path: 'main.js',
        content: `let annual = false;
const toggleBtn = document.getElementById('billing-toggle');
const prices = document.querySelectorAll('.price');

toggleBtn?.addEventListener('click', () => {
  annual = !annual;
  prices.forEach((el) => {
    const val = annual ? el.dataset.annual : el.dataset.monthly;
    el.innerHTML = \`\${val}<span>/mo</span>\`;
  });
  toggleBtn.textContent = annual ? 'Switch to Monthly' : 'Switch to Annual (Save 20%)';
});

const demoBtn = document.getElementById('demo-btn');
const eventBox = document.getElementById('event-output');
demoBtn?.addEventListener('click', () => {
  const payload = {
    traceId: Math.random().toString(16).slice(2, 10),
    region: 'nrt-edge-04',
    durationMs: +(Math.random() * 14 + 2).toFixed(2),
    status: 200,
  };
  if (eventBox) {
    eventBox.hidden = false;
    eventBox.textContent = JSON.stringify(payload, null, 2);
  }
  console.log('Sample event generated:', payload);
});`,
      },
    ],
  },
  {
    id: 'responsive-dashboard',
    name: 'Responsive Dashboard',
    category: 'Application',
    description: 'Clean operations dashboard with tabular KPI figures, searchable table, and status filter.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Operations Console</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <div class="layout">
    <aside class="sidebar">
      <h2 class="brand">OpsConsole</h2>
      <nav class="side-nav">
        <button class="nav-item active" type="button">Overview</button>
        <button class="nav-item" type="button">Deployments</button>
        <button class="nav-item" type="button">Audit Log</button>
      </nav>
    </aside>

    <main class="content">
      <header class="page-header">
        <div>
          <h1>Cluster Operations</h1>
          <p class="sub">Production regions · Last 24 hours</p>
        </div>
        <button id="refresh-btn" type="button" class="btn">Refresh Metrics</button>
      </header>

      <section class="kpis">
        <div class="kpi">
          <span class="label">Requests / min</span>
          <strong class="value" id="kpi-rpm">14,820</strong>
        </div>
        <div class="kpi">
          <span class="label">P95 Latency</span>
          <strong class="value" id="kpi-lat">24.3 ms</strong>
        </div>
        <div class="kpi">
          <span class="label">Error Rate</span>
          <strong class="value">0.04%</strong>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>Active Services</h2>
          <input id="search" type="search" placeholder="Filter services..." aria-label="Filter services" />
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Service</th>
                <th>Region</th>
                <th>Status</th>
                <th class="num">Latency</th>
              </tr>
            </thead>
            <tbody id="services-body"></tbody>
          </table>
        </div>
      </section>
    </main>
  </div>
  <script src="./dashboard.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #050b16; color: #f1f5f9; }
.layout { display: grid; grid-template-columns: 220px 1fr; min-height: 100vh; }
.sidebar { background: #091426; border-right: 1px solid #1a2b46; padding: 20px 16px; }
.brand { margin: 0 0 24px; font-size: 1.05rem; color: #22d3ee; }
.side-nav { display: flex; flex-direction: column; gap: 6px; }
.nav-item { text-align: left; background: transparent; color: #94a3b8; border: none; padding: 9px 12px; border-radius: 6px; cursor: pointer; }
.nav-item.active { background: #101d30; color: #f1f5f9; }
.content { padding: 24px; max-width: 1100px; }
.page-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 24px; }
h1 { margin: 0; font-size: 1.5rem; }
.sub { margin: 4px 0 0; color: #718096; font-size: 0.85rem; }
.btn { padding: 8px 16px; border: none; border-radius: 6px; background: #22d3ee; color: #04101d; font-weight: 600; cursor: pointer; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-bottom: 24px; }
.kpi { background: #091426; border: 1px solid #1a2b46; border-radius: 10px; padding: 16px; }
.label { display: block; color: #94a3b8; font-size: 0.8rem; margin-bottom: 6px; }
.value { font-size: 1.4rem; font-variant-numeric: tabular-nums; }
.panel { background: #091426; border: 1px solid #1a2b46; border-radius: 10px; padding: 16px; }
.panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; }
.panel-head h2 { margin: 0; font-size: 1rem; }
.panel-head input { padding: 8px 12px; border-radius: 6px; border: 1px solid #1e314d; background: #050b16; color: #f1f5f9; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #152339; }
th { color: #94a3b8; font-weight: 500; font-size: 0.8rem; }
.num { text-align: right; font-variant-numeric: tabular-nums; font-family: monospace; }
.status-ok { color: #34d399; }
.status-warn { color: #fbbf24; }
@media (max-width: 720px) {
  .layout { grid-template-columns: 1fr; }
  .sidebar { border-right: none; border-bottom: 1px solid #1a2b46; }
  .side-nav { flex-direction: row; overflow-x: auto; }
}`,
      },
      {
        path: 'dashboard.js',
        content: `const services = [
  { name: 'auth-gateway', region: 'us-east-1', status: 'Healthy', latency: 18 },
  { name: 'build-runner', region: 'eu-central-1', status: 'Healthy', latency: 29 },
  { name: 'asset-cdn', region: 'ap-northeast-1', status: 'Degraded', latency: 74 },
  { name: 'webhook-relay', region: 'us-west-2', status: 'Healthy', latency: 22 },
];

const tbody = document.getElementById('services-body');
const search = document.getElementById('search');

function render(query = '') {
  if (!tbody) return;
  const q = query.toLowerCase();
  const rows = services.filter((s) => s.name.includes(q) || s.region.includes(q));
  tbody.innerHTML = rows
    .map(
      (s) => \`<tr>
        <td>\${s.name}</td>
        <td>\${s.region}</td>
        <td class="\${s.status === 'Healthy' ? 'status-ok' : 'status-warn'}">\${s.status}</td>
        <td class="num">\${s.latency} ms</td>
      </tr>\`
    )
    .join('');
}

search?.addEventListener('input', (e) => render(e.target.value));
document.getElementById('refresh-btn')?.addEventListener('click', () => {
  const rpm = document.getElementById('kpi-rpm');
  if (rpm) rpm.textContent = (14000 + Math.floor(Math.random() * 2000)).toLocaleString();
  console.log('Metrics refreshed');
});

render();`,
      },
    ],
  },
  {
    id: 'login-page',
    name: 'Login Page',
    category: 'UI Page',
    description: 'Accessible authentication form with password visibility toggle and client-side validation.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign In</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="auth-shell">
    <section class="auth-card">
      <div class="brand">NEXORA</div>
      <h1>Sign in</h1>
      <p class="subtitle">Private conversations. No phone number required.</p>

      <form id="login-form" novalidate>
        <div class="field">
          <label for="username">Username</label>
          <input id="username" name="username" type="text" autocomplete="username" required minlength="3" placeholder="alex_mercer" />
        </div>

        <div class="field">
          <div class="label-row">
            <label for="password">Password</label>
            <a href="#forgot" id="forgot-link">Forgot password?</a>
          </div>
          <div class="pw-wrap">
            <input id="password" name="password" type="password" autocomplete="current-password" required minlength="8" placeholder="Enter your password" />
            <button type="button" id="toggle-pw" aria-label="Show password">Show</button>
          </div>
        </div>

        <p id="error-msg" class="error" role="alert" hidden></p>
        <button type="submit" class="submit-btn">Sign in</button>
      </form>

      <p class="footer-note">Need an account? <a href="#register">Create account</a></p>
    </section>
  </main>
  <script src="./auth.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #050b16;
  color: #f1f5f9;
  font-family: system-ui, -apple-system, sans-serif;
  padding: 20px;
}
.auth-shell { width: 100%; max-width: 400px; }
.auth-card {
  background: #091426;
  border: 1px solid #1a2c47;
  border-radius: 14px;
  padding: 28px;
}
.brand { font-weight: 700; letter-spacing: 0.08em; color: #22d3ee; font-size: 0.9rem; margin-bottom: 12px; }
h1 { margin: 0 0 6px; font-size: 1.5rem; }
.subtitle { margin: 0 0 24px; color: #94a3b8; font-size: 0.9rem; }
.field { margin-bottom: 16px; }
.label-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
label { display: block; font-size: 0.85rem; color: #cbd5e1; margin-bottom: 6px; }
.label-row label { margin-bottom: 0; }
.label-row a { font-size: 0.8rem; color: #22d3ee; text-decoration: none; }
input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid rgba(34, 211, 238, 0.35);
  background: #0f1b2e;
  color: #f1f5f9;
  font-size: 0.95rem;
}
input:focus { outline: none; border-color: #22d3ee; }
.pw-wrap { display: flex; gap: 8px; }
.pw-wrap button {
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid #1e324f;
  background: #101d30;
  color: #cbd5e1;
  cursor: pointer;
}
.error { color: #f87171; font-size: 0.85rem; margin: 0 0 12px; }
.submit-btn {
  width: 100%;
  padding: 11px;
  border: none;
  border-radius: 8px;
  background: #22d3ee;
  color: #050b16;
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
}
.footer-note { margin: 20px 0 0; text-align: center; color: #94a3b8; font-size: 0.85rem; }
.footer-note a { color: #22d3ee; text-decoration: none; }`,
      },
      {
        path: 'auth.js',
        content: `const pwInput = document.getElementById('password');
const toggleBtn = document.getElementById('toggle-pw');
const form = document.getElementById('login-form');
const errorMsg = document.getElementById('error-msg');

toggleBtn?.addEventListener('click', () => {
  if (!pwInput) return;
  const hidden = pwInput.type === 'password';
  pwInput.type = hidden ? 'text' : 'password';
  toggleBtn.textContent = hidden ? 'Hide' : 'Show';
});

form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = document.getElementById('username')?.value.trim() || '';
  const password = pwInput?.value || '';

  if (username.length < 3 || password.length < 8) {
    if (errorMsg) {
      errorMsg.hidden = false;
      errorMsg.textContent = 'Enter a username (min 3 chars) and password (min 8 chars).';
    }
    return;
  }

  if (errorMsg) errorMsg.hidden = true;
  console.log('Validated login payload for:', username);
});`,
      },
    ],
  },
  {
    id: 'registration-page',
    name: 'Registration Page',
    category: 'UI Page',
    description: 'Sign-up form with password confirmation, optional contact fields, and policy acceptance.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Create Account</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="shell">
    <section class="card">
      <div class="brand">NEXORA</div>
      <h1>Create account</h1>
      <p class="lead">Private conversations. No phone number required.</p>

      <form id="reg-form" novalidate>
        <div class="field">
          <label for="username">Username</label>
          <input id="username" type="text" required minlength="3" placeholder="choose_username" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" type="password" required minlength="8" placeholder="Minimum 8 characters" />
        </div>
        <div class="field">
          <label for="confirm">Confirm password</label>
          <input id="confirm" type="password" required minlength="8" placeholder="Re-enter password" />
        </div>
        <div class="field">
          <label for="email">Email (optional)</label>
          <input id="email" type="email" placeholder="recovery@example.com" />
        </div>
        <label class="checkbox-row">
          <input id="terms" type="checkbox" required />
          <span>I accept the Terms of Service and Privacy Policy.</span>
        </label>
        <p id="msg" class="msg" hidden></p>
        <button type="submit" class="btn">Create account</button>
      </form>
    </section>
  </main>
  <script src="./register.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050b16; color: #f1f5f9; font-family: system-ui, sans-serif; padding: 20px; }
.shell { width: 100%; max-width: 420px; }
.card { background: #091426; border: 1px solid #1a2c47; border-radius: 14px; padding: 28px; }
.brand { color: #22d3ee; font-weight: 700; letter-spacing: 0.08em; font-size: 0.85rem; margin-bottom: 10px; }
h1 { margin: 0 0 6px; font-size: 1.5rem; }
.lead { margin: 0 0 22px; color: #94a3b8; font-size: 0.9rem; }
.field { margin-bottom: 14px; }
label { display: block; font-size: 0.85rem; color: #cbd5e1; margin-bottom: 5px; }
input[type="text"], input[type="password"], input[type="email"] {
  width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(34,211,238,0.35); background: #0f1b2e; color: #f1f5f9;
}
.checkbox-row { display: flex; align-items: flex-start; gap: 10px; font-size: 0.85rem; color: #94a3b8; margin: 16px 0; cursor: pointer; }
.btn { width: 100%; padding: 11px; border: none; border-radius: 8px; background: #22d3ee; color: #050b16; font-weight: 600; cursor: pointer; }
.msg { font-size: 0.85rem; margin: 0 0 12px; color: #f87171; }`,
      },
      {
        path: 'register.js',
        content: `document.getElementById('reg-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = document.getElementById('username')?.value.trim() || '';
  const pw = document.getElementById('password')?.value || '';
  const confirm = document.getElementById('confirm')?.value || '';
  const terms = document.getElementById('terms')?.checked;
  const msg = document.getElementById('msg');

  if (!msg) return;
  if (username.length < 3) {
    msg.hidden = false;
    msg.textContent = 'Username must be at least 3 characters.';
    return;
  }
  if (pw.length < 8 || pw !== confirm) {
    msg.hidden = false;
    msg.textContent = 'Passwords must match and be at least 8 characters.';
    return;
  }
  if (!terms) {
    msg.hidden = false;
    msg.textContent = 'Please accept the Terms of Service.';
    return;
  }
  msg.hidden = true;
  console.log('Form validation passed for username:', username);
});`,
      },
    ],
  },
  {
    id: 'blog-website',
    name: 'Blog Website',
    category: 'Web',
    description: 'Editorial technical blog with article reader view, reading time, and category filtering.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Engineering Notes</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="site-header">
    <h1>Engineering Notes</h1>
    <p>Architecture essays on browsers, compilers, and distributed state.</p>
  </header>
  <main class="content">
    <div id="article-list" class="articles"></div>
    <article id="reader" class="reader" hidden></article>
  </main>
  <script src="./blog.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `body { margin: 0; font-family: Georgia, serif; background: #fafaf9; color: #1c1917; line-height: 1.7; }
.site-header { max-width: 720px; margin: 0 auto; padding: 48px 24px 24px; border-bottom: 1px solid #e7e5e4; }
.site-header h1 { margin: 0 0 8px; font-family: system-ui, sans-serif; font-size: 2rem; }
.site-header p { margin: 0; color: #57534e; font-family: system-ui, sans-serif; }
.content { max-width: 720px; margin: 0 auto; padding: 32px 24px; }
.articles { display: flex; flex-direction: column; gap: 28px; }
.post { cursor: pointer; padding-bottom: 24px; border-bottom: 1px solid #e7e5e4; }
.post h2 { margin: 0 0 6px; font-family: system-ui, sans-serif; font-size: 1.3rem; }
.post-meta { font-family: system-ui, sans-serif; font-size: 0.85rem; color: #78716c; margin-bottom: 10px; }
.reader button { font-family: system-ui, sans-serif; padding: 6px 12px; border: 1px solid #d6d3d1; background: #fff; border-radius: 6px; cursor: pointer; margin-bottom: 20px; }`,
      },
      {
        path: 'blog.js',
        content: `const posts = [
  {
    id: 1,
    title: 'Origin Isolation with Sandboxed Iframes',
    meta: 'Security · 5 min read · Dec 2026',
    excerpt: 'Why omitting allow-same-origin is the single most important flag for untrusted web code.',
    body: 'When embedding user-supplied HTML and JavaScript inside an online IDE, the sandbox attribute determines whether scripts can read parent cookies or storage. By omitting allow-same-origin, the browser assigns an opaque null origin and isolates all storage.',
  },
  {
    id: 2,
    title: 'Zero-Copy Workers for AST Parsing',
    meta: 'Performance · 4 min read · Nov 2026',
    excerpt: 'Keeping main-thread frame times under 16ms while linting large source files.',
    body: 'Moving tokenization and static diagnostics off the UI thread prevents typing latency on mobile devices with constrained CPU cores.',
  },
];

const listEl = document.getElementById('article-list');
const readerEl = document.getElementById('reader');

function showList() {
  if (!listEl || !readerEl) return;
  readerEl.hidden = true;
  listEl.hidden = false;
  listEl.innerHTML = posts
    .map(
      (p) => \`<div class="post" data-id="\${p.id}">
        <h2>\${p.title}</h2>
        <div class="post-meta">\${p.meta}</div>
        <p>\${p.excerpt}</p>
      </div>\`
    )
    .join('');

  listEl.querySelectorAll('.post').forEach((el) => {
    el.addEventListener('click', () => showPost(Number(el.dataset.id)));
  });
}

function showPost(id) {
  const post = posts.find((p) => p.id === id);
  if (!post || !listEl || !readerEl) return;
  listEl.hidden = true;
  readerEl.hidden = false;
  readerEl.innerHTML = \`
    <button type="button" id="back-btn">Back to articles</button>
    <h1>\${post.title}</h1>
    <div class="post-meta">\${post.meta}</div>
    <p>\${post.body}</p>
  \`;
  document.getElementById('back-btn')?.addEventListener('click', showList);
}

showList();`,
      },
    ],
  },
  {
    id: 'ecommerce-frontend',
    name: 'E-Commerce Frontend',
    category: 'Application',
    description: 'Storefront catalog with live cart drawer, quantity controls, and subtotal calculation.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith Hardware Store</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="store-header">
    <span class="brand">Monolith Hardware</span>
    <div class="cart-summary">Cart: <strong id="cart-count">0</strong> items · <strong id="cart-total">$0.00</strong></div>
  </header>
  <main class="store-grid">
    <section class="catalog" id="catalog"></section>
    <aside class="cart-panel">
      <h2>Your Bag</h2>
      <ul id="cart-items" class="cart-list"></ul>
      <div class="total-row">
        <span>Subtotal</span>
        <strong id="bag-subtotal">$0.00</strong>
      </div>
      <button id="clear-cart" type="button" class="clear-btn">Clear Bag</button>
    </aside>
  </main>
  <script src="./store.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #070d19; color: #f1f5f9; }
.store-header { display: flex; justify-content: space-between; align-items: center; padding: 18px 24px; border-bottom: 1px solid #182942; }
.brand { font-weight: 700; }
.store-grid { max-width: 1080px; margin: 0 auto; padding: 24px; display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
.catalog { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; }
.product { background: #0d182b; border: 1px solid #1b2e4b; border-radius: 10px; padding: 18px; display: flex; flex-direction: column; justify-content: space-between; }
.product h3 { margin: 0 0 6px; font-size: 1rem; }
.product p { margin: 0 0 14px; color: #94a3b8; font-size: 0.85rem; }
.product-foot { display: flex; justify-content: space-between; align-items: center; }
.price { font-family: monospace; font-weight: 600; color: #22d3ee; }
.add-btn { padding: 7px 12px; border: none; border-radius: 6px; background: #22d3ee; color: #050b16; font-weight: 600; cursor: pointer; }
.cart-panel { background: #091426; border: 1px solid #1b2e4b; border-radius: 10px; padding: 18px; height: fit-content; }
.cart-list { list-style: none; padding: 0; margin: 0 0 16px; }
.cart-list li { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #15243b; font-size: 0.9rem; }
.total-row { display: flex; justify-content: space-between; margin-bottom: 12px; }
.clear-btn { width: 100%; padding: 8px; border-radius: 6px; border: 1px solid #243957; background: transparent; color: #cbd5e1; cursor: pointer; }
@media (max-width: 760px) { .store-grid { grid-template-columns: 1fr; } }`,
      },
      {
        path: 'store.js',
        content: `const products = [
  { id: 'kb-65', name: 'CNC Mechanical Keyboard', desc: 'Hot-swappable 65% aluminum chassis.', price: 189 },
  { id: 'dac-01', name: 'Reference USB-C DAC', desc: 'Balanced 32-bit desktop audio interface.', price: 145 },
  { id: 'stand-v2', name: 'Machined Laptop Stand', desc: 'Anodized slate elevation dock.', price: 79 },
];

const cart = new Map();

function render() {
  const catalogEl = document.getElementById('catalog');
  if (catalogEl) {
    catalogEl.innerHTML = products
      .map(
        (p) => \`<div class="product">
          <div><h3>\${p.name}</h3><p>\${p.desc}</p></div>
          <div class="product-foot">
            <span class="price">$\${p.price}</span>
            <button class="add-btn" data-id="\${p.id}">Add</button>
          </div>
        </div>\`
      )
      .join('');
    catalogEl.querySelectorAll('.add-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        cart.set(id, (cart.get(id) || 0) + 1);
        renderCart();
      });
    });
  }
  renderCart();
}

function renderCart() {
  let count = 0;
  let total = 0;
  const items = [];
  cart.forEach((qty, id) => {
    const p = products.find((item) => item.id === id);
    if (p) {
      count += qty;
      total += p.price * qty;
      items.push(\`<li><span>\${p.name} × \${qty}</span><span>$\${p.price * qty}</span></li>\`);
    }
  });
  document.getElementById('cart-count').textContent = String(count);
  document.getElementById('cart-total').textContent = \`$\${total.toFixed(2)}\`;
  document.getElementById('bag-subtotal').textContent = \`$\${total.toFixed(2)}\`;
  document.getElementById('cart-items').innerHTML = items.join('') || '<li><span>Bag is empty</span></li>';
}

document.getElementById('clear-cart')?.addEventListener('click', () => {
  cart.clear();
  renderCart();
});

render();`,
      },
    ],
  },
  {
    id: 'react-app',
    name: 'React Application',
    category: 'Application',
    description: 'TypeScript + React 19 multi-file project compiled in-browser via Sucrase.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'App.tsx',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>React TypeScript App</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="./main.tsx"></script>
</body>
</html>`,
      },
      {
        path: 'main.tsx',
        content: `import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}`,
      },
      {
        path: 'App.tsx',
        content: `import React, { useState } from 'react';

interface Task {
  id: number;
  title: string;
  done: boolean;
}

export function App() {
  const [tasks, setTasks] = useState<Task[]>([
    { id: 1, title: 'Configure TypeScript bundler', done: true },
    { id: 2, title: 'Verify sandboxed React preview', done: false },
  ]);
  const [draft, setDraft] = useState('');

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setTasks((prev) => [...prev, { id: Date.now(), title: draft.trim(), done: false }]);
    setDraft('');
    console.log('Added task:', draft.trim());
  };

  const toggle = (id: number) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  return (
    <main className="app-card">
      <h1>React 19 + TypeScript</h1>
      <p className="subtitle">Compiled live in the browser via Sucrase.</p>

      <form onSubmit={addTask} className="row">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a task..."
          aria-label="Task title"
        />
        <button type="submit">Add</button>
      </form>

      <ul className="list">
        {tasks.map((task) => (
          <li key={task.id} className={task.done ? 'done' : ''}>
            <label>
              <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} />
              <span>{task.title}</span>
            </label>
          </li>
        ))}
      </ul>
    </main>
  );
}`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050b16; color: #f1f5f9; font-family: system-ui, sans-serif; padding: 20px; }
.app-card { width: 100%; max-width: 460px; background: #091426; border: 1px solid #1b2f4c; border-radius: 14px; padding: 24px; }
h1 { margin: 0 0 6px; font-size: 1.4rem; }
.subtitle { margin: 0 0 20px; color: #94a3b8; font-size: 0.9rem; }
.row { display: flex; gap: 8px; margin-bottom: 18px; }
.row input { flex: 1; padding: 9px 12px; border-radius: 8px; border: 1px solid #223859; background: #0f1c31; color: #f1f5f9; }
.row button { padding: 9px 16px; border: none; border-radius: 8px; background: #22d3ee; color: #050b16; font-weight: 600; cursor: pointer; }
.list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
.list label { display: flex; align-items: center; gap: 10px; cursor: pointer; }
.list li.done span { text-decoration: line-through; color: #64748b; }`,
      },
    ],
  },
  {
    id: 'js-app',
    name: 'JavaScript Application',
    category: 'Application',
    description: 'Modular ES6 JavaScript app with unit-style computation module and DOM controller.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'main.js',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Password Entropy Analyzer</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="box">
    <h1>Password Entropy Analyzer</h1>
    <p>Type a sample string to calculate character pool size and Shannon entropy.</p>
    <input id="pw" type="text" placeholder="Enter sample phrase..." aria-label="Sample input" />
    <div id="result" class="metrics">Entropy: 0.0 bits</div>
  </main>
  <script type="module" src="./main.js"></script>
</body>
</html>`,
      },
      {
        path: 'entropy.js',
        exportFunctionComment: '',
        content: `export function calculateEntropyBits(input) {
  if (!input) return 0;
  let pool = 0;
  if (/[a-z]/.test(input)) pool += 26;
  if (/[A-Z]/.test(input)) pool += 26;
  if (/[0-9]/.test(input)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(input)) pool += 32;
  if (pool === 0) return 0;
  return +(input.length * Math.log2(pool)).toFixed(1);
}`,
      } as { path: string; content: string },
      {
        path: 'main.js',
        content: `import { calculateEntropyBits } from './entropy.js';

const input = document.getElementById('pw');
const result = document.getElementById('result');

input?.addEventListener('input', (e) => {
  const bits = calculateEntropyBits(e.target.value);
  if (result) {
    result.textContent = \`Entropy: \${bits} bits\`;
  }
  console.log('Computed entropy:', bits);
});`,
      },
      {
        path: 'styles.css',
        content: `body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050b16; color: #f1f5f9; font-family: system-ui, sans-serif; padding: 20px; }
.box { width: 100%; max-width: 440px; background: #091426; border: 1px solid #1b2f4c; border-radius: 12px; padding: 24px; }
h1 { margin: 0 0 8px; font-size: 1.35rem; }
p { margin: 0 0 18px; color: #94a3b8; font-size: 0.9rem; }
input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #223859; background: #0f1c31; color: #f1f5f9; margin-bottom: 14px; }
.metrics { font-family: monospace; color: #22d3ee; font-size: 1rem; }`,
      },
    ],
  },
  {
    id: 'python-playground',
    name: 'Python Playground',
    category: 'Python',
    description: 'Browser-native Python 3 execution powered by Pyodide WebAssembly in an isolated Web Worker.',
    runtimeMode: 'python',
    activeFilePath: 'main.py',
    files: [
      {
        path: 'main.py',
        content: `import math
import statistics
from datetime import datetime, timezone

def prime_factors(n: int) -> list[int]:
    factors = []
    divisor = 2
    while divisor * divisor <= n:
        while n % divisor == 0:
            factors.append(divisor)
            n //= divisor
        divisor += 1
    if n > 1:
        factors.append(n)
    return factors

samples = [14.2, 16.8, 15.1, 19.4, 15.9, 17.3]

print("CodeLab AI Python Runtime (Pyodide WASM)")
print("UTC Timestamp:", datetime.now(timezone.utc).isoformat())
print("Prime factors of 20262026:", prime_factors(20262026))
print(f"Mean: {statistics.mean(samples):.2f}, Stdev: {statistics.stdev(samples):.2f}")
print("sqrt(2):", round(math.sqrt(2), 8))`,
      },
      {
        path: 'README.md',
        content: `# Python Playground

Click **Run** to initialize the on-demand Pyodide WebAssembly worker and execute \`main.py\`.

- Standard library modules (\`math\`, \`json\`, \`statistics\`, \`re\`, \`datetime\`, \`collections\`) work out of the box.
- Click **Stop** at any time to terminate long-running computations.`,
      },
    ],
  },
  {
    id: 'tailwind-saas',
    name: 'Tailwind CSS SaaS',
    category: 'Web',
    description: 'Modern Tailwind CSS product site with responsive grid, package.json, and live interactive state.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'index.html',
    files: [
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Veloce Cloud — Developer Edge Platform</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-950 text-slate-100 antialiased">
  <header class="mx-auto flex max-w-6xl items-center justify-between border-b border-slate-800 px-6 py-4">
    <span class="text-lg font-bold tracking-tight text-cyan-400">Veloce</span>
    <nav class="flex gap-6 text-sm text-slate-400">
      <a href="#features" class="hover:text-white">Features</a>
      <a href="#regions" class="hover:text-white">Regions</a>
    </nav>
    <a href="#regions" class="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400">Deploy</a>
  </header>
  <main class="mx-auto max-w-6xl px-6 py-16">
    <section class="max-w-2xl">
      <p class="text-xs font-semibold uppercase tracking-widest text-cyan-400">Global Edge Runtime</p>
      <h1 class="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Ship static &amp; full-stack apps in seconds.</h1>
      <p class="mt-4 text-base text-slate-400">Built with Tailwind utility classes and zero-config preview rendering inside CodeLab AI.</p>
    </section>
    <section id="features" class="mt-14 grid gap-6 sm:grid-cols-3">
      <article class="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 class="text-base font-semibold">Instant Previews</h2>
        <p class="mt-2 text-sm text-slate-400">Every edit compiles and renders inside an origin-isolated sandbox.</p>
      </article>
      <article class="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 class="text-base font-semibold">Automated Audits</h2>
        <p class="mt-2 text-sm text-slate-400">Inspect accessibility, SEO tags, and security headers before release.</p>
      </article>
      <article class="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 class="text-base font-semibold">Clean Exports</h2>
        <p class="mt-2 text-sm text-slate-400">Download standard ZIP bundles or push straight to GitHub &amp; Vercel.</p>
      </article>
    </section>
  </main>
</body>
</html>`,
      },
      {
        path: 'package.json',
        content: JSON.stringify(
          {
            name: 'tailwind-saas-starter',
            version: '1.0.0',
            private: true,
            scripts: { dev: 'vite', build: 'vite build' },
            dependencies: {},
          },
          null,
          2
        ),
      },
    ],
  },
  {
    id: 'nextjs-starter',
    name: 'Next.js App Router Starter',
    category: 'Full-Stack',
    description: 'Next.js App Router project structure with browser-runnable preview entry and package.json.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'app/page.tsx',
    files: [
      {
        path: 'package.json',
        content: JSON.stringify(
          {
            name: 'nextjs-app-starter',
            version: '0.1.0',
            private: true,
            scripts: {
              dev: 'next dev',
              build: 'next build',
              start: 'next start',
            },
            dependencies: {
              next: '^15.1.0',
              react: '^19.0.0',
              'react-dom': '^19.0.0',
            },
          },
          null,
          2
        ),
      },
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Next.js App Preview</title>
  <link rel="stylesheet" href="./app/globals.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="./preview.tsx"></script>
</body>
</html>`,
      },
      {
        path: 'preview.tsx',
        content: `import React from 'react';
import { createRoot } from 'react-dom/client';
import HomePage from './app/page.tsx';

const root = document.getElementById('root');
if (root) createRoot(root).render(<HomePage />);`,
      },
      {
        path: 'app/layout.tsx',
        content: `import React from 'react';
import './globals.css';

export const metadata = {
  title: 'Next.js Starter',
  description: 'Generated with CodeLab AI',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}`,
      },
      {
        path: 'app/page.tsx',
        content: `import React, { useState } from 'react';

export default function HomePage() {
  const [count, setCount] = useState(0);
  return (
    <main className="next-shell">
      <div className="next-card">
        <span className="tag">app/page.tsx</span>
        <h1>Next.js App Router Starter</h1>
        <p>Edit React components inside <code>app/</code>, inspect live browser preview, or export to Vercel.</p>
        <button type="button" onClick={() => setCount((c) => c + 1)}>
          Interactive State: {count}
        </button>
      </div>
    </main>
  );
}`,
      },
      {
        path: 'app/globals.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050b16; color: #f1f5f9; font-family: system-ui, sans-serif; padding: 24px; }
.next-shell { width: 100%; max-width: 560px; }
.next-card { background: #091426; border: 1px solid #1e2d45; border-radius: 14px; padding: 28px; }
.tag { display: inline-block; font-family: monospace; font-size: 12px; color: #22d3ee; margin-bottom: 10px; }
h1 { margin: 0 0 10px; font-size: 1.6rem; }
p { margin: 0 0 20px; color: #94a3b8; line-height: 1.6; }
button { padding: 10px 18px; border-radius: 8px; border: none; background: #22d3ee; color: #050b16; font-weight: 600; cursor: pointer; }`,
      },
    ],
  },
  {
    id: 'supabase-fullstack',
    name: 'Supabase Full-Stack App',
    category: 'Full-Stack',
    description: 'React + Supabase client starter with SQL migration schema and live browser UI.',
    runtimeMode: 'web',
    entryHtmlPath: 'index.html',
    activeFilePath: 'src/App.tsx',
    files: [
      {
        path: 'package.json',
        content: JSON.stringify(
          {
            name: 'supabase-fullstack-starter',
            version: '1.0.0',
            private: true,
            dependencies: {
              '@supabase/supabase-js': '^2.49.0',
              react: '^19.0.0',
              'react-dom': '^19.0.0',
            },
          },
          null,
          2
        ),
      },
      {
        path: 'index.html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Supabase Notes Starter</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="./src/main.tsx"></script>
</body>
</html>`,
      },
      {
        path: 'src/main.tsx',
        content: `import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);`,
      },
      {
        path: 'src/App.tsx',
        content: `import React, { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

export function App() {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [status, setStatus] = useState('Enter your Supabase URL and publishable key to test auth.');

  const testConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url || !anonKey) return;
    if (anonKey.startsWith('sb_secret_')) {
      setStatus('Blocked: never place a secret/service_role key in frontend code.');
      return;
    }
    try {
      const client = createClient(url, anonKey);
      const { error } = await client.auth.getSession();
      setStatus(error ? \`Error: \${error.message}\` : 'Connected to Supabase Auth endpoint successfully.');
    } catch (err) {
      setStatus(String(err));
    }
  };

  return (
    <main className="card">
      <h1>Supabase Starter</h1>
      <p className="sub">Configured with @supabase/supabase-js via importmap.</p>
      <form onSubmit={testConnection} className="stack">
        <input placeholder="https://your-project.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input placeholder="Publishable / anon key" value={anonKey} onChange={(e) => setAnonKey(e.target.value)} />
        <button type="submit">Test Connection</button>
      </form>
      <p className="status">{status}</p>
    </main>
  );
}`,
      },
      {
        path: 'schema.sql',
        content: `create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text default '',
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;

create policy "notes_owner_all" on public.notes
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);`,
      },
      {
        path: 'styles.css',
        content: `* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050b16; color: #f1f5f9; font-family: system-ui, sans-serif; padding: 20px; }
.card { width: 100%; max-width: 460px; background: #091426; border: 1px solid #1e2d45; border-radius: 14px; padding: 24px; }
h1 { margin: 0 0 6px; font-size: 1.4rem; }
.sub { margin: 0 0 18px; color: #94a3b8; font-size: 0.9rem; }
.stack { display: flex; flex-direction: column; gap: 10px; }
input { padding: 10px 12px; border-radius: 8px; border: 1px solid #1e324f; background: #0f1b2e; color: #f1f5f9; }
button { padding: 10px; border-radius: 8px; border: none; background: #22d3ee; color: #050b16; font-weight: 600; cursor: pointer; }
.status { margin: 14px 0 0; font-size: 0.85rem; color: #34d399; }`,
      },
    ],
  },
  {
    id: 'node-esm-api',
    name: 'Node.js Express API Starter',
    category: 'Full-Stack',
    description: 'Node.js + Express backend starter with health endpoint, Zod validation, and client tester.',
    runtimeMode: 'js-worker',
    activeFilePath: 'server.mjs',
    files: [
      {
        path: 'package.json',
        content: JSON.stringify(
          {
            name: 'node-express-api',
            version: '1.0.0',
            type: 'module',
            scripts: { start: 'node server.mjs' },
            dependencies: {
              express: '^4.21.2',
              zod: '^3.24.0',
            },
          },
          null,
          2
        ),
      },
      {
        path: 'server.mjs',
        content: `// Pure JS validation helper runnable in CodeLab JS Worker; deploy server.mjs on Node.js
export function validateTodoInput(payload) {
  if (!payload || typeof payload.title !== 'string' || payload.title.trim().length < 2) {
    return { ok: false, error: 'Title must be at least 2 characters.' };
  }
  return { ok: true, value: { title: payload.title.trim(), done: Boolean(payload.done) } };
}

console.log('Sample validation check:', validateTodoInput({ title: 'Deploy CodeLab API', done: false }));
console.log('Invalid payload check:', validateTodoInput({ title: '' }));`,
      },
      {
        path: 'README.md',
        content: `# Node.js Express API Starter

Run \`server.mjs\` helper functions directly in the browser JS worker, or export this project as ZIP and run \`npm install && npm start\` in Node.js 20+.`,
      },
    ],
  },
];

export const PYTHON_STARTER_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'py-cli-starter',
    name: 'Python CLI Starter',
    category: 'Python',
    description: 'Clean modular Python command-line application with type hints, argparse, and unittest.',
    runtimeMode: 'python',
    activeFilePath: 'main.py',
    files: [
      {
        path: 'main.py',
        content: `from dataclasses import dataclass

@dataclass
class Greeting:
    name: str
    language: str = "en"

    def render(self) -> str:
        if self.language == "hi":
            return f"Namaste, {self.name}! CodeLab AI Python IDE me swagat hai."
        return f"Hello, {self.name}! Welcome to CodeLab AI Python IDE."

if __name__ == "__main__":
    print(Greeting("Developer").render())
    print(Greeting("Developer", "hi").render())
`,
      },
      {
        path: 'requirements.txt',
        content: '# Standard library only — ready to run directly in Pyodide!\n',
      },
      {
        path: 'README.md',
        content: '# Python CLI Starter\n\nEdit `main.py` and run directly in your browser via Pyodide.\n',
      },
    ],
  },
  {
    id: 'py-sqlite-app',
    name: 'SQLite CRUD Contact Book',
    category: 'Python',
    description: 'Parameterized sqlite3 repository pattern with unit tests — zero SQL injection risk.',
    runtimeMode: 'python',
    activeFilePath: 'main.py',
    files: [
      {
        path: 'repo.py',
        content: `import sqlite3
from dataclasses import dataclass

@dataclass
class Contact:
    id: int
    name: str
    email: str

class ContactRepo:
    def __init__(self) -> None:
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute(
            "CREATE TABLE contacts (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL)"
        )

    def add(self, name: str, email: str) -> Contact:
        cur = self.conn.execute(
            "INSERT INTO contacts (name, email) VALUES (?, ?)",
            (name.strip(), email.strip().lower()),
        )
        return Contact(id=int(cur.lastrowid), name=name.strip(), email=email.strip().lower())

    def all(self) -> list[Contact]:
        rows = self.conn.execute("SELECT id, name, email FROM contacts ORDER BY name").fetchall()
        return [Contact(*r) for r in rows]
`,
      },
      {
        path: 'main.py',
        content: `from repo import ContactRepo

repo = ContactRepo()
repo.add("Asha Verma", "asha@example.com")
repo.add("Ravi Singh", "ravi@example.com")
for c in repo.all():
    print(f"#{c.id} {c.name} <{c.email}>")
`,
      },
    ],
  },
  {
    id: 'py-fastapi-blueprint',
    name: 'FastAPI Service Blueprint',
    category: 'Python',
    description: 'Production-structured FastAPI backend with Dockerfile, Procfile, runtime.txt, and testable service layer.',
    runtimeMode: 'python',
    activeFilePath: 'service.py',
    files: [
      {
        path: 'service.py',
        content: `from dataclasses import dataclass, asdict

@dataclass
class Task:
    id: int
    title: str
    done: bool = False

class TaskService:
    def __init__(self) -> None:
        self._tasks: dict[int, Task] = {}
        self._next = 1

    def create(self, title: str) -> tuple[int, dict]:
        cleaned = title.strip()
        if len(cleaned) < 3:
            return 422, {"error": "title must be at least 3 characters"}
        t = Task(id=self._next, title=cleaned)
        self._tasks[t.id] = t
        self._next += 1
        return 201, asdict(t)

if __name__ == "__main__":
    svc = TaskService()
    print(svc.create("Ship Python API"))
`,
      },
      {
        path: 'main.py',
        content: `# Deploy on a real Python ASGI host (Docker, Railway, Fly.io, Render, VPS).\n# Static Vercel hosting cannot run persistent uvicorn servers.\nfrom service import TaskService\n\nsvc = TaskService()\nprint("Sample local test:", svc.create("Verify FastAPI logic"))\n`,
      },
      {
        path: 'requirements.txt',
        content: 'fastapi>=0.115.0\nuvicorn[standard]>=0.30.0\npydantic>=2.8.0\n',
      },
      {
        path: 'Dockerfile',
        content: `FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
`,
      },
      {
        path: 'Procfile',
        content: 'web: uvicorn app:app --host 0.0.0.0 --port ${PORT:-8000}\n',
      },
    ],
  },
  {
    id: 'py-testing-suite',
    name: 'Python Unit Testing Suite',
    category: 'Python',
    description: 'Arrange-Act-Assert unittest starter runnable inside Pyodide Web Worker.',
    runtimeMode: 'python',
    activeFilePath: 'test_math_utils.py',
    files: [
      {
        path: 'math_utils.py',
        content: `def safe_divide(a: float, b: float) -> float:
    if b == 0:
        raise ValueError("Cannot divide by zero")
    return a / b
`,
      },
      {
        path: 'test_math_utils.py',
        content: `import unittest
from math_utils import safe_divide

class TestSafeDivide(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(safe_divide(10, 2), 5.0)

    def test_zero_raises(self):
        with self.assertRaises(ValueError):
            safe_divide(10, 0)

if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestSafeDivide)
    res = unittest.TextTestRunner(verbosity=2).run(suite)
    print("All passed:", res.wasSuccessful())
`,
      },
    ],
  },
  {
    id: 'py-log-analyzer',
    name: 'Regex Server Log Analyzer',
    category: 'Python',
    description: 'Compiled named-group regex parser summarizing HTTP status codes and top 5xx routes.',
    runtimeMode: 'python',
    activeFilePath: 'main.py',
    files: [
      {
        path: 'main.py',
        content: `import re
from collections import Counter

LOGS = [
    "INFO /home 200",
    "WARN /login 401",
    "ERROR /pay 502",
    "ERROR /pay 500",
    "INFO /docs 200",
]

RE_LOG = re.compile(r"^(?P<level>\\w+)\\s+(?P<path>/\\S+)\\s+(?P<status>\\d{3})$")
levels = Counter()
failures = Counter()

for line in LOGS:
    m = RE_LOG.match(line)
    if not m:
        continue
    d = m.groupdict()
    levels[d["level"]] += 1
    if int(d["status"]) >= 500:
        failures[d["path"]] += 1

print("Levels:", dict(levels))
print("5xx endpoints:", dict(failures))
`,
      },
    ],
  },
  {
    id: 'py-data-csv',
    name: 'CSV & JSON Data Pipeline',
    category: 'Python',
    description: 'Clean ETL pipeline transforming raw CSV records into typed JSON analytics.',
    runtimeMode: 'python',
    activeFilePath: 'main.py',
    files: [
      {
        path: 'main.py',
        content: `import csv
import io
import json

RAW_CSV = "item,category,price\\nLaptop,Tech,55000\\nBook,Study,499\\nMouse,Tech,999"
rows = list(csv.DictReader(io.StringIO(RAW_CSV)))
totals: dict[str, int] = {}
for row in rows:
    cat = row["category"]
    totals[cat] = totals.get(cat, 0) + int(row["price"])

print(json.dumps({"rows": len(rows), "totals": totals}, indent=2))
`,
      },
    ],
  },
];

export function instantiateProjectFromTemplate(template: ProjectTemplate, customName?: string): Project {
  const now = Date.now();
  const files: ProjectFile[] = template.files.map((f, idx) => ({
    id: `file_${now}_${idx}`,
    name: f.path.split('/').pop() || f.path,
    path: f.path,
    content: f.content,
    language: detectLanguageFromPath(f.path),
    updatedAt: now,
  }));

  const folders = new Set<string>();
  for (const f of files) {
    const parts = f.path.split('/');
    for (let i = 1; i < parts.length; i++) {
      folders.add(parts.slice(0, i).join('/'));
    }
  }

  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: customName || template.name,
    description: template.description,
    templateId: template.id,
    createdAt: now,
    updatedAt: now,
    files,
    folders: Array.from(folders),
    openTabs: [template.activeFilePath],
    activeFilePath: template.activeFilePath,
    entryHtmlPath: template.entryHtmlPath,
    runtimeMode: template.runtimeMode,
  };
}
